import { readConfig } from '@wf/runtime';
import { startDashboard } from '@wf/dashboard';
import { loadBackend } from './backends.js';

const cfg = readConfig();
const mount = document.getElementById('wf-dashboard');
if (cfg && mount) void startDashboard(mount, cfg, loadBackend, mount.dataset.siteName ?? '');
