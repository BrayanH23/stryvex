import { exercises } from './program.js';

// Photo IDs are local sprite filenames. Video IDs match the credits in media/.
const guides = {
  'floor-press': [227, null, 'Lie on your back with knees bent and wrists over elbows. Lower until your upper arms gently meet the floor, pause, then press up.'],
  'push-up': [575, null, 'Brace your trunk and keep your body in a straight line. Lower your chest between your hands, then push the floor away.'],
  'arnold-press': [26, null, 'Start with palms facing you at shoulder height. Rotate your palms forward as you press up, then reverse slowly.'],
  'front-raise': [299, 80, 'Stand tall with a slight bend in your elbows. Lift to shoulder height without swinging, then lower slowly.'],
  'triceps-kickback': [835, 248, 'Hinge forward and keep your upper arm close to your ribs. Extend the elbow, pause, then slowly bend it. Repeat on both sides.'],
  'bent-row': [85, 98, 'Hinge at the hips, brace your torso and let the weights hang. Draw both elbows back toward your hips, then lower under control.'],
  'rear-delt-row': [229, null, 'Support your chest on an incline bench. Unlike the standard row shown, keep elbows wide and pull toward your upper ribs to target the rear delts.'],
  'concentration-curl': [182, null, 'Rest your upper arm against your inner thigh. Curl toward your shoulder without moving the upper arm. Lower slowly and repeat on both sides.'],
  'reverse-lunge': [241, null, 'Step one foot back and lower your rear knee toward the floor. Drive through your front foot to stand. Repeat on both sides.'],
  'single-leg-rdl': [381, null, 'Use dumbbells in place of the kettlebell shown. Soften the standing knee and hinge as your other leg reaches back. Keep hips square and stand tall. Repeat on both sides.'],
  'seated-calf': [244, null, 'Sit with the weight supported on your thigh just above the knee. Raise the heel, pause, then lower slowly. Work both sides.'],
  'glute-bridge': [109, null, 'Start with the bodyweight bridge shown. If adding a dumbbell, hold it securely across your hips. Press through your feet and squeeze your glutes without arching your back.'],
  'dead-bug': [193, null, 'Lie on your back with hips and knees bent. Keep your lower back steady as you slowly extend opposite arm and leg. Return and alternate.'],
  'flat-press': [223, 194, 'Plant both feet and keep your shoulder blades against the bench. Lower the weights beside your chest with wrists over elbows, then press up.'],
  'incline-press': [346, 200, 'Set a low incline and plant both feet. Lower the weights beside your upper chest, then press up without lifting your shoulders off the bench.'],
  'shoulder-press': [245, 189, 'Sit tall with your back supported and wrists above elbows. Press overhead without arching your back. Lower slowly to shoulder height.'],
  'lateral-raise': [674, 184, 'With soft elbows, raise the weights out and slightly forward to shoulder height. Keep shoulders relaxed and lower without swinging.'],
  'triceps-extension': [767, 233, 'Grip one dumbbell securely with both hands overhead. Keep upper arms steady as you bend your elbows to lower it behind your head, then extend.'],
  'single-arm-row': [490, 96, 'Support yourself on a stable bench. Pull the weight toward your hip without rotating your torso. Lower fully and repeat on both sides.'],
  'chest-supported-row': [229, null, 'Rest your chest against an incline bench. Pull your elbows back toward your ribs, pause and lower without lifting your chest.'],
  'reverse-fly': [596, 185, 'Keep your torso steady and elbows slightly bent. Sweep your arms out to the sides, then return slowly. The photo shows a bench-supported option.'],
  'incline-curl': [343, null, 'Sit against an incline bench with arms hanging down. Keep your upper arms still while curling the weights up. Lower under control.'],
  'hammer-curl': [311, 227, 'Keep palms facing each other and elbows close to your sides. Curl up without rocking your torso, then lower slowly.'],
  'goblet-squat': [304, null, 'Hold one dumbbell close to your chest. Sit down between your hips with knees tracking over toes. Drive through your whole foot to stand.'],
  'romanian-deadlift': [800, 180, 'Keep a soft bend in your knees. Push hips back, keeping the weights close to your legs. Stop when you feel a hamstring stretch and drive your hips forward to stand.'],
  'split-squat': [742, 155, 'Rest your rear foot on a stable bench. Lower your rear knee toward the floor and drive through your front foot to rise. Repeat on both sides.'],
  'calf-raise': [763, null, 'Stand tall with the weights at your sides. Rise onto the balls of your feet, pause, then lower slowly without bouncing.'],
  plank: [546, null, 'Place elbows below shoulders. Brace your trunk and squeeze your glutes. Hold a straight line from head to heels while breathing steadily.'],
  'biceps-curl': [225, 224, 'Keep elbows beside your ribs and palms facing forward. Curl without swinging, then slowly straighten your arms.'],
  'skull-crusher': [449, 236, 'Lie back with the weights above your shoulders. Bend at the elbows to lower them beside your head, then straighten your arms.'],
  'hip-thrust': [52, 245, 'Use one dumbbell across your hips in place of the barbell shown. Support your upper back on a stable bench. Press through both feet until hips are level with your torso, then lower.'],
  'kneeling-band-crunch': [113, null, 'Use a securely anchored high band instead of the cable shown. Kneel with hands beside your head and curl your ribs toward your pelvis, keeping hips steady.'],
  'reverse-crunch': [595, null, 'Lie on your back with bent knees. Curl your pelvis toward your ribs, lifting your hips slightly without swinging your legs. Lower slowly.'],
};

const byId = new Map(Object.values(exercises).map(e => [e.id, e]));
export function guideButton(exercise, compact = false) {
  const e = byId.get(exercise.id);
  if (!e || !guides[e.id]) return '';
  const [photo, video] = guides[e.id];
  const label = video ? 'Watch demo' : 'Form guide';
  const sets = exercise.logs?.length ?? exercise.sets;
  const reps = exercise.minReps === exercise.maxReps ? exercise.minReps : exercise.minReps + '–' + exercise.maxReps;
  const side = exercise.weightMode === 'per-side' || e.id === 'split-squat';
  const play = video ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4v16l13-8z"/></svg>' : '';
  return `<button class="${compact ? 'guide-link' : 'movement'}" data-guide="${e.id}" aria-haspopup="dialog">
    <span class="preview-image" data-photo="${photo}" style="background-image:url('./media/${photo}.webp')">${play}</span>
    ${compact ? label : `<span class="movement-name">${e.name}<small>${e.muscle}</small></span>
    <span class="movement-dose">${sets} sets <b>×</b> ${reps} ${exercise.unit === 'seconds' ? 'sec' : side ? 'per side' : 'reps'}</span>
    <span class="chevron" aria-hidden="true"></span>`}
  </button>`;
}

export async function showGuide(id) {
  const e = byId.get(id);
  if (!e || !guides[id]) return;
  const [photo, video, cues] = guides[id];
  const dialog = document.createElement('dialog');
  dialog.className = 'form-guide';
  dialog.setAttribute('aria-labelledby', 'guide-title');
  dialog.innerHTML = `<form method="dialog"><p class="eyebrow accent">${e.muscle} · ${e.equipment}</p>
    <button aria-label="Close guide">×</button></form>
    <h2 id="guide-title">${e.name}</h2>
    ${video ? '<video muted playsinline controls loop hidden aria-label="Silent exercise demonstration"></video>' : ''}
    <img src="./media/${photo}.webp" alt="Two positions of the movement">
    ${video ? '<div class="demo-tools" hidden><button data-slow aria-pressed="false">Half speed</button><button data-stills>View photos</button></div>' : ''}
    <p>${cues}</p>
    ${video ? '<small hidden>Video by Goulart via wger · Edited · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a> · <a href="./media/credits.txt" target="_blank" rel="noopener">Sources</a></small>' : ''}`;
  document.body.append(dialog);
  let url;
  const player = dialog.querySelector('video');
  dialog.addEventListener('close', () => {
    player?.pause();
    if (url) URL.revokeObjectURL(url);
    dialog.remove();
  });
  dialog.addEventListener('click', event => {
    const { left, top, right, bottom } = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < left || event.clientX > right ||
      event.clientY < top || event.clientY > bottom)) dialog.close();
  });
  dialog.showModal();
  if (!video) return;
  // A local blob supports seeking on mobile even when offline with a cached full response.
  try {
    const response = await fetch(`./media/${video}.mp4`);
    if (!response.ok) return;
    const blob = await response.blob();
    if (!dialog.open) return;
    url = URL.createObjectURL(blob);
    const photos = dialog.querySelector('img');
    const credits = dialog.querySelector('small');
    const tools = dialog.querySelector('.demo-tools');
    const slow = tools.querySelector('[data-slow]');
    const stills = tools.querySelector('[data-stills]');
    slow.onclick = () => {
      const half = player.playbackRate !== 0.5;
      player.playbackRate = half ? 0.5 : 1;
      slow.setAttribute('aria-pressed', String(half));
    };
    stills.onclick = () => {
      const showVideo = player.hidden;
      if (!showVideo) player.pause();
      player.hidden = slow.hidden = credits.hidden = !showVideo;
      photos.hidden = showVideo;
      stills.textContent = showVideo ? 'View photos' : 'View video';
      if (showVideo) player.play().catch(() => {});
    };
    player.onloadedmetadata = () => {
      if (!dialog.open) return;
      tools.hidden = false;
      photos.hidden = true;
      credits.hidden = player.hidden = false;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) player.play().catch(() => {});
    };
    player.onerror = () => {
      photos.hidden = false;
      tools.hidden = credits.hidden = player.hidden = true;
    };
    player.src = url;
    player.load();
  } catch {
    // The self-contained photo guide and cues stay available.
  }
}

// Browse planned lifts and substitutes without opening or changing a session.
export function showLibrary() {
  const library = document.createElement('dialog');
  library.className = 'form-guide library';
  library.setAttribute('aria-labelledby', 'library-title');
  library.innerHTML = `<form method="dialog">
    <h2 id="library-title">Exercise library</h2>
    <button aria-label="Close library">×</button>
  </form>
  <div class="library-filters">
    <input type="search" aria-label="Search exercises" placeholder="Search exercises">
    <button aria-pressed="false">Videos</button>
  </div>
  <p class="muted" role="status"></p>
  <div class="library-list"></div>`;
  const query = library.querySelector('input');
  const filter = library.querySelector('[aria-pressed]');
  const list = library.querySelector('.library-list');
  function update() {
    const words = query.value.toLowerCase().trim().split(/[\s-]+/);
    const results = [...byId.values()].filter(e => {
      const text = [e.name, e.muscle, e.equipment].join(' ').toLowerCase();
      return words.every(w => text.includes(w)) &&
        (filter.getAttribute('aria-pressed') === 'false' || guides[e.id][1]);
    });
    list.innerHTML = results.map(e => guideButton(e)).join('');
    library.querySelector('[role=status]').textContent = results.length
      ? results.length + (results.length === 1 ? ' exercise' : ' exercises')
      : 'No matches. Try another search or clear the video filter.';
    list.scrollTop = 0;
  }
  query.oninput = update;
  filter.onclick = () => {
    filter.setAttribute('aria-pressed', String(filter.getAttribute('aria-pressed') !== 'true'));
    update();
  };
  list.onclick = event => {
    const button = event.target.closest('[data-guide]');
    if (button) showGuide(button.dataset.guide);
  };
  library.onclose = () => library.remove();
  document.body.append(library);
  update();
  library.showModal();
}
