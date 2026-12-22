# Xeno Beat • Polar Circuit

Deploy the contents of this folder to the publishing root of a GitHub Pages repository. Keep index.html beside the audio folder. All asset paths are relative and no build step or external service is required. For local testing, run `python -m http.server 8000` here and open http://localhost:8000.

## Music
Each page load requests audio/polar-circuit.mp3. Launch enables audio. The bundled original instrumental uses a 128 BPM beat grid starting at zero. To ship a different song, replace the MP3 and change the default grid in loadTrack() to findBeats(buf.getChannelData(0),buf.sampleRate) or supply your own array of beat times in seconds.

Load MP3s accepts one or several local tracks. Next skips or restarts. Default restores Polar Circuit. The game analyzes one custom track at a time in browser memory. Percussive tracks work best. Very long tracks can take time to decode. Custom tracks are never uploaded or saved. Effects have a separate volume control.

## Flight manual
Steer with A/D, arrows or drag near the bottom. Music fires the guns. Every fourth beat adds two bolts. Without playable music the gun fires automatically and Space increases its rate. Switch weapons with 1–3 or the weapon button. Pulse fires straight, Rail penetrates cover and enemies, Scatter adds angled bolts. Shift dashes in your last direction. E triggers a nova above you. Tap or click the upper arena to aim one. Nova clears hostile shots and damages nearby enemies. Esc or Menu pauses.

Ornaments aim fast shots, gifts fire straight and reindeer fire fans. Break both green gifts to expose Santa Prime every fifth wave. Arcade lasts ten waves. Survival starts with one life and continues until defeat. Autopilot steers for you and leaves upgrade choices to you.

## Display
Canvas2D renders the arena. Balanced and Ultra add an approximate single bounce using a low-resolution distance field and three directional radiance cascades. Fast skips indirect light. WebGPU optionally applies bloom on a second canvas. Reduced motion suppresses this pass and reduces flashes. Fast and Canvas2D are the lightest combination.
