// The idea, the assumptions and the rollout plan, for judges and new members.
import { html } from '../ui.js';
import { t } from '../i18n.js';

let root;
export async function show(container) { root = container; draw(); }
export const redraw = () => draw();
export const actions = {};

function draw() {
  if (!root?.isConnected) return;
  root.innerHTML = html`
  <h1>${t('nav_how')}</h1>
  <section class="card prose">
    <h2>The problem is not stock. It is finding a part that fits, fast.</h2>
    <ol>
      <li><b>Say what broke.</b> Messy text, Hinglish, Marathi digits or a QR sticker on the machine.</li>
      <li><b>Fit check.</b> Size, seal, clearance, PNP/NPN, coil voltage. Wrong parts are filtered out with the reason.</li>
      <li><b>Ask the right three.</b> Ranked by how soon the line can restart, then widened round by round.</li>
      <li><b>A live inbox per firm.</b> A private link that rings on the store’s phone. No app, no login, in English, Hindi or Marathi.</li>
      <li><b>Safe handover.</b> A 4-digit code at pickup, a return date for borrowed parts.</li>
    </ol>
  </section>
  <section class="card prose">
    <h2>Why firms would join</h2>
    <ul>
      <li><b>Nothing to upload first.</b> Dealers and factories that are likely to hold a part are simply asked. Each answer is remembered.</li>
      <li><b>Nobody sees your shelves.</b> No browsing, no directory, names revealed only after a match.</li>
      <li><b>Few, relevant alerts.</b> A “no” stops repeat questions for two weeks.</li>
    </ul>
  </section>
  <section class="card prose">
    <h2>Start small, then grow</h2>
    <ul>
      <li><b>Weeks 1 to 4:</b> 8 to 10 factories and 3 bearing, belt and electrical dealers in Hingna MIDC, onboarded in person.</li>
      <li><b>Months 2 to 3:</b> Butibori and MIHAN. Industry associations act as the trust anchor for who can join.</li>
      <li><b>Later:</b> other Vidarbha clusters. Dealers pay a small fee per filled order; asking stays free for factories.</li>
    </ul>
    <p><b>How we will know it works (pilot targets):</b> median time to first “yes” under 10 minutes, more than 60% of requests filled within 2 hours, and unmet demand shrinking month on month.</p>
  </section>
  <section class="card prose">
    <h2>What is assumed, and what is not built yet</h2>
    <ul>
      <li>Restart time = usual reply time + packing + ride at 22 km/h on 1.3× straight-line distance + 5 minutes handover.</li>
      <li>All firms, stock and history here are sample data.</li>
      <li>Alerts ring only while the inbox page is open. Reaching a closed phone needs SMS or the WhatsApp Business API, which is the next step.</li>
      <li>A real pilot needs phone-number login and verified membership before it goes live.</li>
      <li>The fit check is a first filter. A technician still confirms the label before fitting.</li>
    </ul>
  </section>`.toString();
}
