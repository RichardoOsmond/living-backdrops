# living-backdrops

Moving scenes behind the conversation in the Claude desktop app's Code tab, with a gallery to choose from.

## Choosing a backdrop

`/backdrop` opens the gallery. Each card has a picture of the theme and its buttons:

- **Preview** shows the theme behind your chat without saving it. Then **Keep** it or **Go back**.
- **Turn on** and **Turn off** do just that. One theme shows at a time, and new sessions open with the one you left on.

`/backdrop firefly-meadow` turns a theme on by name, and `/backdrop off` turns it off.

## Themes

**Firefly Meadow**: grass, a few stars, a moon and 40 fireflies.

- Fireflies near the pointer drift toward it and glow brighter.
- A click on empty background releases a burst of fireflies.
- While Claude works they blink faster. When it finishes they pulse once together.
- The moon fills from a crescent to full as the context window fills.
- `/fireflies` turns the meadow on or off, and `/fireflies party` changes the fireflies' colors for 10 seconds.

Themes are drawn by a shader. Where the shader can't play, such as under Reduce Motion, a simpler SVG shows, without the pointer, click, working and party effects. The mod makes no network requests, reads no files and touches no tool calls.

## Install

In the Claude desktop app, click + next to the prompt box, then Plugins, then Add marketplace with `RichardoOsmond/living-backdrops`, then Add plugin.

At the prompt of a Claude Code terminal session:

```
/plugin install living-backdrops --marketplace RichardoOsmond/living-backdrops
```

Answer `y` to add the marketplace, then choose a scope.

From a shell:

```
claude plugin install living-backdrops --marketplace RichardoOsmond/living-backdrops
```
