//! What happens while a request travels: how long each phase takes and where it was redirected.

use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant};

use reqwest::dns::{Addrs, Name, Resolve, Resolving};

use super::types::{Phase, PhaseTiming, Redirect};

/// Told about every phase as soon as it ends.
pub type Progress = Arc<dyn Fn(PhaseTiming) + Send + Sync>;

#[derive(Default)]
struct Recorded {
    dns: Option<Duration>,
    connect: Option<Duration>,
    dns_failed: bool,
    redirects: Vec<Redirect>,
}

pub struct Recorder {
    progress: Progress,
    recorded: Mutex<Recorded>,
}

impl Recorder {
    pub fn new(progress: Progress) -> Arc<Self> {
        Arc::new(Self {
            progress,
            recorded: Mutex::default(),
        })
    }

    pub fn report(&self, phase: Phase, elapsed: Duration) {
        (self.progress)(PhaseTiming {
            phase,
            ms: millis(elapsed),
        });
    }

    fn resolved(&self, elapsed: Duration, failed: bool) {
        {
            let mut recorded = self.lock();
            recorded.dns = Some(recorded.dns.unwrap_or_default() + elapsed);
            recorded.dns_failed |= failed;
        }
        if !failed {
            self.report(Phase::Dns, elapsed);
        }
    }

    /// `elapsed` covers the whole connector, which resolves the name first.
    pub fn connected(&self, elapsed: Duration) {
        let connecting = {
            let mut recorded = self.lock();
            let connecting = elapsed.saturating_sub(recorded.dns.unwrap_or_default());
            recorded.connect = Some(recorded.connect.unwrap_or_default() + connecting);
            connecting
        };
        self.report(Phase::Connect, connecting);
    }

    pub fn redirected(&self, redirect: Redirect) {
        self.lock().redirects.push(redirect);
    }

    pub fn redirects(&self) -> Vec<Redirect> {
        self.lock().redirects.clone()
    }

    pub fn dns_failed(&self) -> bool {
        self.lock().dns_failed
    }

    /// The finished phases, given when the headers arrived and when the body ended.
    pub fn timings(&self, headers_after: Duration, total: Duration) -> Vec<PhaseTiming> {
        let recorded = self.lock();
        let dns = recorded.dns.unwrap_or_default();
        let connect = recorded.connect.unwrap_or_default();
        [
            recorded.dns.map(|elapsed| (Phase::Dns, elapsed)),
            recorded.connect.map(|elapsed| (Phase::Connect, elapsed)),
            Some((Phase::Wait, headers_after.saturating_sub(dns + connect))),
            Some((Phase::Download, total.saturating_sub(headers_after))),
        ]
        .into_iter()
        .flatten()
        .map(|(phase, elapsed)| PhaseTiming {
            phase,
            ms: millis(elapsed),
        })
        .collect()
    }

    fn lock(&self) -> MutexGuard<'_, Recorded> {
        self.recorded.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

pub fn millis(elapsed: Duration) -> u64 {
    elapsed.as_millis() as u64
}

/// The system resolver, timed.
pub struct TimedResolver(pub Arc<Recorder>);

impl Resolve for TimedResolver {
    fn resolve(&self, name: Name) -> Resolving {
        let recorder = Arc::clone(&self.0);
        Box::pin(async move {
            let started = Instant::now();
            let found = tokio::net::lookup_host((name.as_str(), 0)).await;
            recorder.resolved(started.elapsed(), found.is_err());
            let addresses: Addrs = Box::new(found?.collect::<Vec<_>>().into_iter());
            Ok(addresses)
        })
    }
}
