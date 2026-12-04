#!/usr/bin/env node
/**
 * wf-panel: Michael's local overview of all sites.
 *   wf-panel collect                     collect once (what the daily task runs)
 *   wf-panel serve                       local UI on http://localhost:4800 (catches up if the last run is > 24 h old)
 *   wf-panel install-task [HH:MM]        register the daily Windows scheduled task (default 09:00)
 *   wf-panel invite <site> <email> [--owner]   add an editor; prints the password-setup link to send them
 *   wf-panel editors <site>              list editors
 *   wf-panel remove-editor <site> <email>
 */
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAdminClient } from '@wf/firebase/admin';
import { loadConfig, PANEL_DIR, type PanelConfig } from './config.js';
import { collectAll } from './collect.js';
import { startServer } from './server.js';
import { Store } from './store.js';

const [cmd, ...args] = process.argv.slice(2);

function site(cfg: PanelConfig, id: string | undefined) {
  const s = cfg.sites.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown site "${id}". Known: ${cfg.sites.map((x) => x.id).join(', ')}`);
  return createAdminClient({ name: `cli-${s.id}`, serviceAccountPath: s.serviceAccount, projectId: s.projectId, emulator: s.emulator });
}

async function main() {
  switch (cmd) {
    case 'collect': {
      const cfg = loadConfig();
      const store = new Store(cfg.dataDir);
      await collectAll(cfg, store);
      store.close();
      break;
    }
    case 'serve': {
      const cfg = loadConfig();
      const store = new Store(cfg.dataDir);
      startServer(cfg, store);
      console.log(`Overview panel: http://localhost:${cfg.port}`);
      const last = store.lastRun();
      if (!last || Date.now() - new Date(last.at).getTime() > 24 * 3600_000) {
        console.log('Last collection is older than 24 h, collecting now…');
        await collectAll(cfg, store);
      }
      break;
    }
    case 'install-task': {
      const at = args[0] ?? '09:00';
      if (!/^\d{2}:\d{2}$/.test(at)) throw new Error('Time must be HH:MM');
      const cli = fileURLToPath(import.meta.url);
      const node = process.execPath;
      // StartWhenAvailable: if the laptop was off at that time, run as soon as it is on again.
      const ps = [
        `$a = New-ScheduledTaskAction -Execute '${node}' -Argument '"${cli}" collect' -WorkingDirectory '${resolve(PANEL_DIR)}'`,
        `$t = New-ScheduledTaskTrigger -Daily -At ${at}`,
        `$s = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopIfGoingOnBatteries -AllowStartIfOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 30)`,
        `Register-ScheduledTask -TaskName 'Website framework overview' -Description 'Daily collection for the website overview panel' -Action $a -Trigger $t -Settings $s -Force | Out-Null`,
        `Write-Output 'Scheduled daily at ${at}.'`,
      ].join('; ');
      if (process.platform !== 'win32') {
        console.log('Not on Windows. Add this to crontab instead:\n' + `${at.slice(3)} ${at.slice(0, 2)} * * * "${node}" "${cli}" collect`);
        break;
      }
      console.log(execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { encoding: 'utf8' }));
      break;
    }
    case 'invite': {
      const cfg = loadConfig();
      const [siteId, email] = args;
      if (!email) throw new Error('Usage: wf-panel invite <site> <email> [--owner]');
      const admin = site(cfg, siteId);
      const { link } = await admin.inviteEditor(email, args.includes('--owner') ? 'owner' : 'editor');
      console.log(`Added ${email} to ${siteId}. Send them this link to set their password:\n${link}`);
      await admin.close();
      break;
    }
    case 'editors': {
      const cfg = loadConfig();
      const admin = site(cfg, args[0]);
      for (const e of await admin.listEditors()) console.log(`${e.role.padEnd(7)} ${e.email}`);
      await admin.close();
      break;
    }
    case 'remove-editor': {
      const cfg = loadConfig();
      const admin = site(cfg, args[0]);
      await admin.removeEditor(args[1]!);
      console.log(`Removed ${args[1]} from ${args[0]} (account disabled).`);
      await admin.close();
      break;
    }
    default:
      console.log('Commands: collect | serve | install-task [HH:MM] | invite <site> <email> [--owner] | editors <site> | remove-editor <site> <email>');
  }
}

main().catch((e) => {
  console.error(String(e?.message ?? e));
  process.exit(1);
});
