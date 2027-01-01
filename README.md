# living-backdrops

Moving scenes behind the conversation in the Claude desktop app's Code tab, with a gallery to choose from.

## Choosing a backdrop

`/backdrop` opens the gallery. Each card has a picture of the theme and its buttons:

- **Preview**, or a press on the picture, shows the theme behind your chat without saving it. Then **Keep** it or **Go back**.
- **Turn on** and **Turn off** do just that. One theme shows at a time, and new sessions open with the one you left on.

`/backdrop firefly-meadow` turns a theme on by name, and `/backdrop off` turns it off.

## Themes

| Theme | Your pointer | A click anywhere | While Claude works, then when it finishes | As the context window fills |
|---|---|---|---|---|
| **Firefly Meadow** (`firefly-meadow`) | Fireflies drift to it and glow | Releases a burst of fireflies | They blink faster, then pulse once together | The moon fills |
| **Koi Pond** (`koi-pond`) | Koi swim over and circle it | Drops food, which the koi rush to | Koi swim faster, then one ripple crosses the pond | Lotus flowers open |
| **Rainy Window** (`rainy-window`) | Wipes the mist, which slowly returns | Sends drops running down the glass | Rain gets heavier, then the city lights glow | Mist climbs the glass |
| **Tide Pool** (`tide-pool`) | Stirs up glowing plankton | Sends out a ring of light | The swell rolls faster, then one bright wave crosses | The tide rises |
| **Lantern Festival** (`lantern-festival`) | Lanterns sway away from it, like a breeze | Releases a new lantern | Lanterns rise faster, then all flare together | The sky fills with lanterns |
| **Snow Globe** (`snow-globe`) | Pushes the snowflakes aside | Sends up a swirl of snow | Snow falls harder, then settles with a sparkle | Snow piles up |
| **Little Galaxy** (`little-galaxy`) | Bends nearby stars, like gravity | Sets off a supernova | The galaxy spins faster, then a pulse leaves the core | More spiral arms appear |

`/fireflies` turns the meadow on or off, and `/fireflies party` changes the fireflies' colors for 10 seconds.

While Claude waits for your answer to a question, the app doesn't tell the scene where your pointer is, so each scene plays by itself until you answer.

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

## License

[MIT](LICENSE)
