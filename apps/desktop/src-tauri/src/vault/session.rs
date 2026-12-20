use std::time::{Duration, Instant};

pub const DEFAULT_SESSION_MINUTES: u64 = 5;
pub const MIN_SESSION_MINUTES: u64 = 1;
pub const MAX_SESSION_MINUTES: u64 = 30;

const SECONDS_PER_MINUTE: u64 = 60;

/// The window during which protected values can be revealed, edited or copied
/// without verifying again.
#[derive(Debug)]
pub struct UnlockSession {
    length: Duration,
    expires_at: Option<Instant>,
}

impl Default for UnlockSession {
    fn default() -> Self {
        Self {
            length: minutes(DEFAULT_SESSION_MINUTES),
            expires_at: None,
        }
    }
}

impl UnlockSession {
    pub fn set_minutes(&mut self, requested: u64) {
        self.length = minutes(requested.clamp(MIN_SESSION_MINUTES, MAX_SESSION_MINUTES));
    }

    pub fn start(&mut self, now: Instant) {
        self.expires_at = Some(now + self.length);
    }

    pub fn end(&mut self) {
        self.expires_at = None;
    }

    pub fn is_active(&self, now: Instant) -> bool {
        self.seconds_left(now) > 0
    }

    pub fn seconds_left(&self, now: Instant) -> u64 {
        self.expires_at.map_or(0, |deadline| {
            deadline.saturating_duration_since(now).as_secs()
        })
    }
}

fn minutes(count: u64) -> Duration {
    Duration::from_secs(count * SECONDS_PER_MINUTE)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_be_inactive_when_never_started() {
        let session = UnlockSession::default();

        assert!(!session.is_active(Instant::now()));
    }

    #[test]
    fn should_expire_after_the_configured_length() {
        let now = Instant::now();
        let mut session = UnlockSession::default();
        session.start(now);

        assert!(session.is_active(now + Duration::from_secs(299)));
        assert!(!session.is_active(now + Duration::from_secs(300)));
    }

    #[test]
    fn should_clamp_configured_length_to_the_allowed_range() {
        let now = Instant::now();
        let mut session = UnlockSession::default();

        session.set_minutes(500);
        session.start(now);
        assert_eq!(session.seconds_left(now), MAX_SESSION_MINUTES * 60);

        session.set_minutes(0);
        session.start(now);
        assert_eq!(session.seconds_left(now), MIN_SESSION_MINUTES * 60);
    }

    #[test]
    fn should_be_inactive_when_ended_early() {
        let now = Instant::now();
        let mut session = UnlockSession::default();
        session.start(now);

        session.end();

        assert!(!session.is_active(now));
    }
}
