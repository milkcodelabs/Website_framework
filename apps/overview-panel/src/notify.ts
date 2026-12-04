/** Desktop notifications without extra dependencies (D-011). Windows toast via PowerShell. */
import { spawn } from 'node:child_process';

const psEscape = (s: string) => s.replace(/'/g, "''").replace(/[\r\n]+/g, ' ');
const xmlEscape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function notify(title: string, body: string): Promise<void> {
  return new Promise((resolve) => {
    let cmd: string;
    let args: string[];
    if (process.platform === 'win32') {
      const xml = `<toast><visual><binding template="ToastGeneric"><text>${xmlEscape(title)}</text><text>${xmlEscape(body)}</text></binding></visual></toast>`;
      const script = [
        '[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null',
        '[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null',
        '$x = New-Object Windows.Data.Xml.Dom.XmlDocument',
        `$x.LoadXml('${psEscape(xml)}')`,
        // PowerShell's own AppUserModelID, so no app registration is needed.
        "$app = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe'",
        '[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($app).Show([Windows.UI.Notifications.ToastNotification]::new($x))',
      ].join('; ');
      cmd = 'powershell.exe';
      args = ['-NoProfile', '-NonInteractive', '-Command', script];
    } else if (process.platform === 'darwin') {
      cmd = 'osascript';
      args = ['-e', `display notification ${JSON.stringify(body)} with title ${JSON.stringify(title)}`];
    } else {
      cmd = 'notify-send';
      args = [title, body];
    }
    try {
      const p = spawn(cmd, args, { stdio: 'ignore', windowsHide: true });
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
