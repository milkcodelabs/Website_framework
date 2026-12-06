/** Desktop notifications without extra dependencies (D-011). Windows toast via PowerShell. */
import { spawn } from 'node:child_process';

const xmlEscape = (s: string) =>
  s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function notify(title: string, body: string): Promise<void> {
  return new Promise((resolve) => {
    let cmd: string;
    let args: string[];
    let env: NodeJS.ProcessEnv = process.env;
    if (process.platform === 'win32') {
      const xml = `<toast><visual><binding template="ToastGeneric"><text>${xmlEscape(title)}</text><text>${xmlEscape(body)}</text></binding></visual></toast>`;
      const script = [
        '[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null',
        '[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null',
        '$x = New-Object Windows.Data.Xml.Dom.XmlDocument',
        // The XML is passed in an environment variable, never spliced into the script: the text can contain
        // values that came from site visitors (D-022).
        '$x.LoadXml($env:WF_TOAST_XML)',
        // PowerShell's own AppUserModelID, so no app registration is needed.
        "$app = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe'",
        '[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($app).Show([Windows.UI.Notifications.ToastNotification]::new($x))',
      ].join('; ');
      cmd = 'powershell.exe';
      args = ['-NoProfile', '-NonInteractive', '-Command', script];
      env = { ...process.env, WF_TOAST_XML: xml };
    } else if (process.platform === 'darwin') {
      cmd = 'osascript';
      // Text goes in as arguments, not script source.
      args = ['-e', 'on run argv', '-e', 'display notification (item 2 of argv) with title (item 1 of argv)', '-e', 'end run', title, body];
    } else {
      cmd = 'notify-send';
      args = [title, body];
    }
    try {
      const p = spawn(cmd, args, { stdio: 'ignore', windowsHide: true, env });
      p.on('error', () => {
        console.log(`[notify] ${title}: ${body}`);
        resolve();
      });
      p.on('exit', () => resolve());
    } catch {
      console.log(`[notify] ${title}: ${body}`);
      resolve();
    }
  });
}
