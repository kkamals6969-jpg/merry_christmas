/**
 * Interactive Floating Controls Manager
 *
 * Wires the translucent control bar (Pause/Resume, Rotation Speed,
 * Snow ON/OFF, Lights ON/OFF, Music Mute/Unmute, Restart, Fullscreen) to the
 * AnimationController and background music system.
 */
export function initControls(animationController, musicSystem) {
  const panel = document.getElementById('control-panel');
  const btnPlayPause = document.getElementById('btn-play-pause');
  const playIcon = btnPlayPause.querySelector('.ctrl-icon');
  const playLabel = btnPlayPause.querySelector('.ctrl-label');

  const sliderSpeed = document.getElementById('slider-speed');
  const btnSnow = document.getElementById('btn-snow');
  const btnLights = document.getElementById('btn-lights');
  const btnMusic = document.getElementById('btn-music');
  const musicIcon = btnMusic.querySelector('.ctrl-icon');
  const musicLabel = btnMusic.querySelector('.ctrl-label');
  const btnRestart = document.getElementById('btn-restart');
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const fsLabel = btnFullscreen.querySelector('.ctrl-label');

  let isPaused = false;
  let snowOn = true;
  let lightsOn = true;
  let musicOn = true;
  let idleTimer = null;

  const wakePanel = () => {
    panel.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      panel.classList.add('idle');
    }, 4200);
  };

  const togglePause = () => {
    isPaused = !isPaused;
    animationController.setPaused(isPaused);
    btnPlayPause.setAttribute('aria-pressed', String(isPaused));
    btnPlayPause.classList.toggle('active', isPaused);
    playIcon.textContent = isPaused ? '▶' : '❚❚';
    playLabel.textContent = isPaused ? 'Resume' : 'Pause';
    wakePanel();
  };

  btnPlayPause.addEventListener('click', togglePause);

  sliderSpeed.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    animationController.setRotationSpeed(Number.isFinite(val) ? val : 0.65);
    wakePanel();
  });

  btnSnow.addEventListener('click', () => {
    snowOn = !snowOn;
    animationController.setSnowEnabled(snowOn);
    btnSnow.classList.toggle('active', snowOn);
    btnSnow.setAttribute('aria-pressed', String(snowOn));
    wakePanel();
  });

  btnLights.addEventListener('click', () => {
    lightsOn = !lightsOn;
    animationController.setLightsEnabled(lightsOn);
    btnLights.classList.toggle('active', lightsOn);
    btnLights.setAttribute('aria-pressed', String(lightsOn));
    wakePanel();
  });

  btnMusic.addEventListener('click', () => {
    musicSystem.unlock();
    musicOn = !musicOn;
    musicSystem.setMuted(!musicOn);
    btnMusic.classList.toggle('active', musicOn);
    btnMusic.setAttribute('aria-pressed', String(musicOn));
    musicIcon.textContent = musicOn ? '♫' : '♪';
    musicLabel.textContent = musicOn ? 'Music' : 'Muted';
    wakePanel();
  });

  btnRestart.addEventListener('click', () => {
    if (isPaused) {
      togglePause();
    }
    animationController.restartIntro();
    wakePanel();
  });

  const syncFullscreenUI = () => {
    const active = Boolean(document.fullscreenElement);
    btnFullscreen.classList.toggle('active', active);
    btnFullscreen.setAttribute('aria-pressed', String(active));
    fsLabel.textContent = active ? 'Exit' : 'Full';
  };

  btnFullscreen.addEventListener('click', async () => {
    wakePanel();
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Gracefully ignore if fullscreen is blocked by embed/browser policy
    }
    syncFullscreenUI();
  });

  document.addEventListener('fullscreenchange', syncFullscreenUI);

  // Keyboard shortcuts for convenience
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault();
      togglePause();
    } else if (e.key === 'r' || e.key === 'R') {
      animationController.restartIntro();
    }
  });

  // Subtle idle dimming so controls never distract from the art installation
  window.addEventListener('pointermove', wakePanel, { passive: true });
  window.addEventListener('touchstart', wakePanel, { passive: true });
  wakePanel();
}
