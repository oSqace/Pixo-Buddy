# Pixo Buddy

A little purple pixel cat that lives by your message box in Claude Code. Made by Space.

![Pixo asleep, dreaming of pizza, money and more](docs/dreams.png)

## What Pixo does

- **Walks around** on your message box, from one end to the other.
- **Works with Claude:** it builds its desk and types while Claude works. The screen shows what Claude is doing, such as thinking, writing code or running tests.
- **Gets visitors:** when the work takes longer, a frog, a robot, a slice of toast, a ghost, a mushroom, a penguin, an axolotl and a mouse take turns on top of the screen.
- **Naps and dreams** of pizza, money, a rocket and more.
- **Can be thrown:** hold the left mouse button on Pixo, carry it over the chat and let go. It wobbles like jelly, bounces off the edges and lands on the box again.

![Its friends on top of the screen](docs/friends.png)

## Install

You need Claude Code with support for plugin hook modules (built and tested on 2.1.355, on Windows).

**In the Claude desktop app:** click + next to the message box, then Plugins, Add marketplace with `oSqace/Pixo-Buddy`, then Add plugin.

**In a terminal:**

```
claude plugin install pixo-buddy --marketplace oSqace/Pixo-Buddy
```

If it says that Git is missing, install it from [git-scm.com](https://git-scm.com) first. Then restart the app.

## Commands

| Command | What it does |
| --- | --- |
| `/pixo` | Opens a slider for how much Pixo bounces |
| `/pixo bounce 7` | Sets the bounce from 1 (hardly) to 10 (wild), 5 is normal |
| `/pixo off` and `/pixo on` | Sends Pixo away and brings it back |
| `/pixo sleep` and `/pixo wake` | Sends Pixo to bed and wakes it up |
| `/pixo reset` | Back to normal |
| `/pixo help` | Lists the commands |

## Good to know

- High up over the chat, Pixo flies behind the text, and solid boxes such as code blocks hide it.
- Pixo sets an empty backdrop of its own, so a theme with a backdrop cannot run beside it.
- In a terminal it is drawn with block characters, without the desk.

## Privacy

Pixo makes no network requests. It saves only how much it is to bounce, whether it is off, and its own version number. It notices that you are typing, so that it stays awake, but neither reads nor changes what you type. For its screen it looks at the names of Claude's tools, and at whether a command runs tests or git.

## License

MIT, see [LICENSE](LICENSE).

This is a fan-made plugin, not an official Anthropic product.
