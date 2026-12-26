//! Ends the unlock session when Windows locks the screen, signs out or suspends (SPEC §5.6).

use tauri::{Manager, Runtime, WebviewWindow};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::System::RemoteDesktop::{
    NOTIFY_FOR_THIS_SESSION, WTSRegisterSessionNotification,
};
use windows::Win32::UI::Shell::{DefSubclassProc, SetWindowSubclass};
use windows::Win32::UI::WindowsAndMessaging::{
    PBT_APMSUSPEND, WM_POWERBROADCAST, WM_WTSSESSION_CHANGE, WTS_SESSION_LOCK, WTS_SESSION_LOGOFF,
};

use crate::vault::VaultService;

const SUBCLASS_ID: usize = 1;

/// Whether a window message means the person stopped using this computer.
fn leaves_the_session(message: u32, event: usize) -> bool {
    match message {
        WM_WTSSESSION_CHANGE => [WTS_SESSION_LOCK, WTS_SESSION_LOGOFF]
            .iter()
            .any(|&candidate| candidate as usize == event),
        WM_POWERBROADCAST => event == PBT_APMSUSPEND as usize,
        _ => false,
    }
}

pub fn watch<R: Runtime>(window: &WebviewWindow<R>) -> Result<(), String> {
    let handle = window.hwnd().map_err(|error| error.to_string())?;
    let handle = HWND(handle.0);
    let callback: Box<Box<dyn Fn()>> = Box::new({
        let app = window.app_handle().clone();
        Box::new(move || app.state::<VaultService>().lock_for_system())
    });
    // The subclass lives as long as the window, which lives as long as the app.
    let data = Box::into_raw(callback) as usize;
    unsafe {
        if !SetWindowSubclass(handle, Some(subclass), SUBCLASS_ID, data).as_bool() {
            return Err("could not watch the window messages".to_owned());
        }
        WTSRegisterSessionNotification(handle, NOTIFY_FOR_THIS_SESSION)
            .map_err(|error| error.to_string())
    }
}

unsafe extern "system" fn subclass(
    window: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _id: usize,
    data: usize,
) -> LRESULT {
    if leaves_the_session(message, wparam.0) {
        // SAFETY: `data` is the callback leaked in `watch`, never freed.
        let lock = unsafe { &*(data as *const Box<dyn Fn()>) };
        lock();
    }
    unsafe { DefSubclassProc(window, message, wparam, lparam) }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_react_to_locking_signing_out_and_suspending_only() {
        assert!(leaves_the_session(
            WM_WTSSESSION_CHANGE,
            WTS_SESSION_LOCK as usize
        ));
        assert!(leaves_the_session(
            WM_WTSSESSION_CHANGE,
            WTS_SESSION_LOGOFF as usize
        ));
        assert!(leaves_the_session(
            WM_POWERBROADCAST,
            PBT_APMSUSPEND as usize
        ));
        assert!(!leaves_the_session(WM_POWERBROADCAST, 0));
        assert!(!leaves_the_session(0, WTS_SESSION_LOCK as usize));
    }
}
