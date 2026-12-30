import { registry } from '../../memory/registry';
import { cap, synthetic } from '../../tests/integrity-fixture';
const [, , profile, id] = process.argv;
const m = registry(profile, 'open', synthetic).memory(id);
let polls = 0;
m.applyForget(m.planForget('req'), cap, {
  get aborted() {
    if (++polls === 2) process.kill(process.pid, 'SIGKILL');
    return false;
  },
} as AbortSignal);
