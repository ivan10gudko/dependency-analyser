use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

pub fn project_candidate(root: &Path, path: &str) -> PathBuf {
    let candidate = Path::new(path);
    if candidate.is_absolute() {
        candidate.to_path_buf()
    } else {
        root.join(candidate)
    }
}

pub fn shell_path(path: &Path) -> String {
    let text = path.to_string_lossy();
    if let Some(rest) = text.strip_prefix(r"\\?\UNC\") {
        return format!(r"\\{rest}");
    }
    text.strip_prefix(r"\\?\").unwrap_or(&text).to_string()
}

pub fn explorer_select_arg(path: &Path) -> String {
    format!("/select,{}", shell_path(path))
}

/// Directory that contains `path`. File managers open this folder.
pub fn containing_folder(path: &Path) -> &Path {
    path.parent()
        .filter(|parent| !parent.as_os_str().is_empty())
        .unwrap_or(path)
}

pub fn reveal(path: &Path) -> Result<(), String> {
    if cfg!(windows) {
        reveal_windows(path)
    } else if cfg!(target_os = "macos") {
        reveal_macos(path)
    } else if cfg!(target_os = "linux") {
        reveal_linux(path)
    } else {
        Err("reveal in folder is not supported on this system".into())
    }
}

fn reveal_windows(path: &Path) -> Result<(), String> {
    Command::new("explorer")
        .arg(explorer_select_arg(path))
        .spawn()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

fn reveal_macos(path: &Path) -> Result<(), String> {
    let status = Command::new("open")
        .arg("-R")
        .arg(path)
        .status()
        .map_err(|error| error.to_string())?;
    if status.success() {
        Ok(())
    } else {
        Err(format!("open exited with {status}"))
    }
}

fn reveal_linux(path: &Path) -> Result<(), String> {
    // GNOME Files freezes on org.freedesktop.FileManager1.ShowItems, so open
    // the file's own directory instead of asking the manager to select it.
    Command::new("xdg-open")
        .arg(containing_folder(path))
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn joins_relative_module_id_onto_project_root() {
        let root = Path::new("/home/dev/project");
        assert_eq!(
            project_candidate(root, "src/app.ts"),
            PathBuf::from("/home/dev/project/src/app.ts")
        );
    }

    #[test]
    fn keeps_absolute_paths() {
        let root = Path::new("/home/dev/project");
        assert_eq!(
            project_candidate(root, "/home/dev/project/src/app.ts"),
            PathBuf::from("/home/dev/project/src/app.ts")
        );
    }

    #[test]
    fn strips_windows_verbatim_prefix() {
        assert_eq!(
            shell_path(Path::new(r"\\?\C:\repo\src\app.ts")),
            r"C:\repo\src\app.ts"
        );
        assert_eq!(
            shell_path(Path::new(r"\\?\UNC\server\share\app.ts")),
            r"\\server\share\app.ts"
        );
    }

    #[test]
    fn explorer_select_uses_one_argument() {
        assert_eq!(
            explorer_select_arg(Path::new(r"\\?\C:\repo\src\app.ts")),
            r"/select,C:\repo\src\app.ts"
        );
    }

    #[test]
    fn opens_the_files_directory_not_the_project_root() {
        assert_eq!(
            containing_folder(Path::new("/home/dev/project/lib/utils.ts")),
            Path::new("/home/dev/project/lib")
        );
    }
}
