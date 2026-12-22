# Nightside (working title)

A space station survival prototype. In sunlight you prepare; in the planet's shadow you defend.
Three small versions of the same loop, all reached from one title screen.

Play: https://kevintngo.github.io/space-survival/

| Version | View | Prepare | Defend |
|---|---|---|---|
| 1. Keep the lights on | First person | Carry power cells to the battery | Light the corridor it is walking down |
| 2. Count the crew | Security cameras | Note where each crew member sleeps | Find the one who isn't crew |
| 3. Hold the doors | From above | Board up the doors | It only moves where you aren't looking |

Built with three.js (WebGPU, falling back to WebGL 2) and Vite. All models, textures and sounds are generated in code.

    npm install
    npm run dev      # http://localhost:5298
    npm run build
    ./scripts/publish.sh   # builds and updates the hosted page
