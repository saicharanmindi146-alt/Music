/* ===================================================================
   ALL MIGHT — EXACT VIDEO REPLICA SCRIPT & BACKGROUND EFFECTS
   =================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  /* -------------------------------------------------------------
     1. HERO INTERACTIVE PLAYER DECK & REALTIME AUDIO
     ------------------------------------------------------------- */
  const playerStateText = document.getElementById('playerStateText');
  const trackCounterText = document.getElementById('trackCounterText');
  const waveformContainer = document.getElementById('waveformContainer');
  const currentTrackTitle = document.getElementById('currentTrackTitle');
  const currentTrackArtist = document.getElementById('currentTrackArtist');
  const scrubberSlider = document.getElementById('scrubberSlider');
  const scrubberFillBar = document.getElementById('scrubberFillBar');
  const timeElapsed = document.getElementById('timeElapsed');
  const timeDuration = document.getElementById('timeDuration');
  const btnPrevTrack = document.getElementById('btnPrevTrack');
  const btnPlayPause = document.getElementById('btnPlayPause');
  const playPauseIcon = document.getElementById('playPauseIcon');
  const btnNextTrack = document.getElementById('btnNextTrack');
  const trackItems = document.querySelectorAll('.track-item');
  const playerDeck = document.getElementById('playerDeck');

  const tracks = [
    { title: "Plus Ultra", artist: "Hollow Signal", duration: "3:42", sec: 222 },
    { title: "Late Night Drive", artist: "Neon Ward", duration: "4:15", sec: 255 },
    { title: "Blue Room", artist: "Blue Room Trio", duration: "5:08", sec: 308 },
    { title: "Max Output", artist: "Kinetic", duration: "2:58", sec: 178 },
    { title: "Tokyo Nightfall", artist: "Shibuya Sound", duration: "4:32", sec: 272 },
    { title: "Sunday Soul", artist: "The Groove", duration: "3:50", sec: 230 },
    { title: "Deep Focus", artist: "Nordic Wave", duration: "6:10", sec: 370 },
    { title: "Horizon", artist: "Solaris", duration: "4:45", sec: 285 }
  ];

  let currentIdx = 0;
  let isPlaying = false;
  let progressRatio = 0.0;
  let audioContext = null;
  let masterGain = null;
  let synthOscs = [];
  let animFrameId = null;

  // Generate 26 vertical soundbars for the waveform box
  const numBars = 26;
  const bars = [];
  if (waveformContainer) {
    waveformContainer.innerHTML = '';
    for (let i = 0; i < numBars; i++) {
      const bar = document.createElement('div');
      bar.className = 'wave-bar';
      waveformContainer.appendChild(bar);
      bars.push(bar);
    }
  }

  // Set default initial wave shapes
  function updateWaveformHeights(active = false, phase = 0) {
    bars.forEach((bar, i) => {
      if (active) {
        // Natural audio spectrum harmonics
        const norm = i / numBars;
        const wave1 = Math.sin(phase * 4 + i * 0.45) * 0.35 + 0.35;
        const wave2 = Math.cos(phase * 2.5 - i * 0.3) * 0.25;
        const wave3 = Math.sin(phase * 7 + i * 0.8) * 0.15;
        const bell = Math.sin(norm * Math.PI) * 0.85 + 0.15;
        const heightPct = Math.max(12, Math.min(95, (wave1 + wave2 + wave3 + 0.2) * bell * 100));
        bar.style.height = `${heightPct}%`;
      } else {
        // Subtle resting wave profile
        const norm = i / numBars;
        const base = Math.sin(norm * Math.PI) * 55 + 15;
        bar.style.height = `${base}%`;
      }
    });
  }
  updateWaveformHeights(false);

  // Web Audio ambient synthesizer
  function initAudioSynth() {
    if (audioContext) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    audioContext = new AudioCtx();
    masterGain = audioContext.createGain();
    masterGain.gain.setValueAtTime(0.0001, audioContext.currentTime);

    const filter = audioContext.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(8000, audioContext.currentTime);

    filter.connect(masterGain);
    masterGain.connect(audioContext.destination);

    // D minor 9th audiophile chord: D3 (146.8), A3 (220), F4 (349.2), C5 (523.2)
    const freqs = [146.83, 220.00, 349.23, 523.25];
    freqs.forEach((f, idx) => {
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, audioContext.currentTime);
      gain.gain.setValueAtTime(0.06, audioContext.currentTime);
      osc.connect(gain);
      gain.connect(filter);
      osc.start();
      synthOscs.push(osc);
    });
  }

  function play() {
    initAudioSynth();
    if (audioContext && audioContext.state === 'suspended') {
      audioContext.resume();
    }
    if (masterGain) {
      masterGain.gain.cancelScheduledValues(audioContext.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.2, audioContext.currentTime + 0.6);
    }
    isPlaying = true;
    playerStateText.textContent = 'PLAYING';
    playPauseIcon.textContent = '⏸';
    runAnimationLoop();
  }

  function pause() {
    if (masterGain && audioContext) {
      masterGain.gain.cancelScheduledValues(audioContext.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.0001, audioContext.currentTime + 0.4);
    }
    isPlaying = false;
    playerStateText.textContent = 'PAUSED';
    playPauseIcon.textContent = '▶';
    updateWaveformHeights(false);
  }

  btnPlayPause.addEventListener('click', () => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  });

  // Track selection
  function loadTrack(idx) {
    currentIdx = idx;
    const t = tracks[idx];
    currentTrackTitle.textContent = t.title;
    currentTrackArtist.textContent = t.artist;
    trackCounterText.textContent = `Track ${idx + 1} / ${tracks.length}`;
    timeDuration.textContent = t.duration;
    progressRatio = 0.0;
    updateScrubberUI();

    trackItems.forEach((item, i) => {
      if (i === idx) {
        item.classList.add('active');
        item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else {
        item.classList.remove('active');
      }
    });
  }

  trackItems.forEach((item) => {
    item.addEventListener('click', () => {
      const idx = parseInt(item.dataset.index, 10);
      loadTrack(idx);
      if (!isPlaying) play();
    });
  });

  btnPrevTrack.addEventListener('click', () => {
    const nextIdx = (currentIdx - 1 + tracks.length) % tracks.length;
    loadTrack(nextIdx);
  });

  btnNextTrack.addEventListener('click', () => {
    const nextIdx = (currentIdx + 1) % tracks.length;
    loadTrack(nextIdx);
  });

  // Scrubber click & drag
  scrubberSlider.addEventListener('click', (e) => {
    const rect = scrubberSlider.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    progressRatio = Math.max(0, Math.min(1, clickX / rect.width));
    updateScrubberUI();
  });

  function updateScrubberUI() {
    scrubberFillBar.style.width = `${progressRatio * 100}%`;
    const curSec = Math.floor(progressRatio * tracks[currentIdx].sec);
    const m = Math.floor(curSec / 60);
    const s = curSec % 60;
    timeElapsed.textContent = `${m}:${s.toString().padStart(2, '0')}`;
  }

  // Animation Loop for real-time waveform & progress
  let wavePhase = 0;
  function runAnimationLoop() {
    if (!isPlaying) return;
    wavePhase += 0.05;
    updateWaveformHeights(true, wavePhase);

    // Advance track progress
    progressRatio += (1 / (tracks[currentIdx].sec * 60));
    if (progressRatio >= 1) {
      loadTrack((currentIdx + 1) % tracks.length);
    }
    updateScrubberUI();

    requestAnimationFrame(runAnimationLoop);
  }

  /* -------------------------------------------------------------
     2. HORIZONTAL CARDS SHOWCASE SCROLLBAR & DRAG
     ------------------------------------------------------------- */
  const cardsScrollContainer = document.getElementById('cardsScrollContainer');
  const customTrackThumb = document.getElementById('customTrackThumb');
  const scrollArrowLeft = document.getElementById('scrollArrowLeft');
  const scrollArrowRight = document.getElementById('scrollArrowRight');

  if (cardsScrollContainer && customTrackThumb) {
    function updateHorizontalTrackbar() {
      const maxScroll = cardsScrollContainer.scrollWidth - cardsScrollContainer.clientWidth;
      if (maxScroll > 0) {
        const ratio = cardsScrollContainer.scrollLeft / maxScroll;
        const maxThumbMove = 100 - 35; // 35% thumb width
        customTrackThumb.style.transform = `translateX(${ratio * maxThumbMove * 2.85}%)`;
      }
    }

    cardsScrollContainer.addEventListener('scroll', updateHorizontalTrackbar, { passive: true });

    scrollArrowLeft.addEventListener('click', () => {
      cardsScrollContainer.scrollBy({ left: -320, behavior: 'smooth' });
    });

    scrollArrowRight.addEventListener('click', () => {
      cardsScrollContainer.scrollBy({ left: 320, behavior: 'smooth' });
    });

    // Touch / mouse drag support
    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;

    cardsScrollContainer.addEventListener('mousedown', (e) => {
      isDown = true;
      startX = e.pageX - cardsScrollContainer.offsetLeft;
      scrollLeft = cardsScrollContainer.scrollLeft;
      cardsScrollContainer.style.cursor = 'grabbing';
    });

    window.addEventListener('mouseup', () => {
      isDown = false;
      if (cardsScrollContainer) cardsScrollContainer.style.cursor = 'grab';
    });

    cardsScrollContainer.addEventListener('mousemove', (e) => {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - cardsScrollContainer.offsetLeft;
      const walk = (x - startX) * 1.5;
      cardsScrollContainer.scrollLeft = scrollLeft - walk;
    });
  }

  /* -------------------------------------------------------------
     3. BACKGROUND EFFECTS: CENTRAL 4-POINT STAR REACTION
     ------------------------------------------------------------- */
  const focalCenterStar = document.getElementById('focalCenterStar');
  const focalStarGlow = document.getElementById('focalStarGlow');
  const focalEmblemWrap = document.getElementById('focalEmblemWrap');
  const focalAmbientFog = document.getElementById('focalAmbientFog');

  if (focalCenterStar && focalEmblemWrap) {
    window.addEventListener('scroll', () => {
      const rect = focalEmblemWrap.getBoundingClientRect();
      const vh = window.innerHeight;

      if (rect.top < vh && rect.bottom > 0) {
        const progress = (vh - rect.top) / (vh + rect.height);
        const rotation = (progress - 0.5) * 120;
        const scale = 0.9 + Math.sin(progress * Math.PI) * 0.3;

        focalCenterStar.style.transform = `rotate(${rotation}deg) scale(${scale})`;
        if (focalStarGlow) {
          focalStarGlow.style.transform = `scale(${1 + Math.sin(progress * Math.PI) * 0.5})`;
          focalStarGlow.style.opacity = `${0.4 + Math.sin(progress * Math.PI) * 0.6}`;
        }
      }
    }, { passive: true });

    focalEmblemWrap.addEventListener('mousemove', (e) => {
      const rect = focalEmblemWrap.getBoundingClientRect();
      const x = e.clientX - (rect.left + rect.width / 2);
      const y = e.clientY - (rect.top + rect.height / 2);

      if (focalStarGlow) {
        focalStarGlow.style.transform = `translate(${x * 0.12}px, ${y * 0.12}px) scale(1.2)`;
      }
      if (focalAmbientFog) {
        focalAmbientFog.style.transform = `translate(calc(-50% + ${x * 0.08}px), calc(-20% + ${y * 0.08}px))`;
      }
    });

    focalEmblemWrap.addEventListener('mouseleave', () => {
      if (focalStarGlow) focalStarGlow.style.transform = 'translate(0, 0) scale(1)';
      if (focalAmbientFog) focalAmbientFog.style.transform = 'translate(-50%, -20%)';
    });
  }

  /* -------------------------------------------------------------
     4. KINETIC TEXT PARALLAX ("TURN IT UP")
     ------------------------------------------------------------- */
  const kineticGiantText = document.querySelector('.kinetic-giant-text');
  if (kineticGiantText) {
    window.addEventListener('scroll', () => {
      const scrolled = window.scrollY;
      kineticGiantText.style.transform = `translateX(${Math.sin(scrolled * 0.001) * 35}px)`;
    }, { passive: true });
  }

  /* -------------------------------------------------------------
     5. SCATTERED ASSET CLOUD: FLOATING PARALLAX MIX TILES
     ------------------------------------------------------------- */
  const scatteredTiles = document.querySelectorAll('.scattered-mix-tile');
  const cloudSection = document.querySelector('.scattered-cloud-section');

  if (cloudSection && scatteredTiles.length > 0) {
    cloudSection.addEventListener('mousemove', (e) => {
      const rect = cloudSection.getBoundingClientRect();
      const mouseX = (e.clientX - rect.left) / rect.width - 0.5;
      const mouseY = (e.clientY - rect.top) / rect.height - 0.5;

      scatteredTiles.forEach((tile) => {
        const speed = parseFloat(tile.dataset.speed) || 1.5;
        const xOffset = mouseX * speed * 35;
        const yOffset = mouseY * speed * 35;
        tile.style.transform = `translate3d(${xOffset}px, ${yOffset}px, 0)`;
      });
    });

    cloudSection.addEventListener('mouseleave', () => {
      scatteredTiles.forEach((tile) => {
        tile.style.transform = 'translate3d(0, 0, 0)';
      });
    });

    // Clicking a mix tile loads track into the top deck
    scatteredTiles.forEach((tile) => {
      tile.addEventListener('click', () => {
        const title = tile.querySelector('.mix-title-text').textContent;
        currentTrackTitle.textContent = title;
        currentTrackArtist.textContent = "Smart Crate Mix";
        progressRatio = 0.0;
        updateScrubberUI();

        playerDeck.scrollIntoView({ behavior: 'smooth', block: 'center' });
        playerDeck.style.boxShadow = '0 0 50px rgba(168, 85, 247, 0.9)';
        setTimeout(() => {
          playerDeck.style.boxShadow = '';
        }, 1200);

        if (!isPlaying) play();
      });
    });
  }

  /* -------------------------------------------------------------
     6. ARTIST RELEASES "LISTEN →" ACTIONS
     ------------------------------------------------------------- */
  const loadTrackButtons = document.querySelectorAll('.load-video-track');
  loadTrackButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const title = btn.dataset.title;
      const artist = btn.dataset.artist;

      currentTrackTitle.textContent = title;
      currentTrackArtist.textContent = artist;
      progressRatio = 0.0;
      updateScrubberUI();

      playerDeck.scrollIntoView({ behavior: 'smooth', block: 'center' });
      playerDeck.style.boxShadow = '0 0 60px rgba(168, 85, 247, 0.95)';
      setTimeout(() => {
        playerDeck.style.boxShadow = '';
      }, 1400);

      if (!isPlaying) play();
    });
  });

  /* -------------------------------------------------------------
     7. FLOATING CORNER STAR: SCROLL TO TOP
     ------------------------------------------------------------- */
  const floatingCornerStar = document.getElementById('floatingCornerStar');
  if (floatingCornerStar) {
    floatingCornerStar.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* -------------------------------------------------------------
     8. CTA BROWSER PLAY BUTTON FEEDBACK
     ------------------------------------------------------------- */
  const browserPlayBtn = document.getElementById('browserPlayBtn');
  if (browserPlayBtn) {
    browserPlayBtn.addEventListener('click', (e) => {
      e.preventDefault();
      browserPlayBtn.textContent = 'Launching Web DAC...';
      playerDeck.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => {
        browserPlayBtn.textContent = 'Play in your browser';
        if (!isPlaying) play();
      }, 700);
    });
  }
});
