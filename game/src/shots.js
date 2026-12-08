// Rooftop Cup — staged screenshot scenes.
// One job: put the game into each shot's moment (title, action, goal, trophy)
// so the screenshots show the game at its best and most complete.
// Scenes are driven through the window.__roof handle only.
export const SHOTS = [
  {
    name: 'cover',
    file: 'cover.jpg',
    setup: async (page) => {
      // Mid-match action: Gold #10 has the ball near the box, 1-0, 01:16 left.
      await page.evaluate(() => {
        window.__roof.kickoff('gold');
        window.__roof.setClock(76);
        window.__roof.setScore(1, 0);
        window.__roof.stagePossession('gold', 10, 900, 300);
      });
      await page.keyboard.down('KeyD');
      await new Promise((r) => setTimeout(r, 900));
      await page.keyboard.up('KeyD');
    },
  },
  {
    name: 'goal',
    file: 'goal.jpg',
    setup: async (page) => {
      // The GOAL! banner + confetti, right after Gold scores.
      await page.evaluate(() => {
        window.__roof.kickoff('gold');
        window.__roof.setClock(64);
        window.__roof.setScore(1, 0);
        window.__roof.stagePossession('gold', 10, 980, 340);
        window.__roof.forceGoal('gold');
      });
      await new Promise((r) => setTimeout(r, 900));
    },
  },
  {
    name: 'title',
    file: 'title.jpg',
    setup: async (page) => {
      // The title screen over the court, skyline, and string lights.
      await page.evaluate(() => {
        // Fresh load is already on the title screen; nothing to stage.
      });
      await new Promise((r) => setTimeout(r, 700));
    },
  },
  {
    name: 'trophy',
    file: 'trophy.jpg',
    setup: async (page) => {
      // Full-time, Gold lift the cup: 2-1, trophy + confetti.
      await page.evaluate(() => {
        window.__roof.forceFulltime('gold', 2, 1);
      });
      await new Promise((r) => setTimeout(r, 900));
    },
  },
];
