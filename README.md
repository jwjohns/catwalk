# Catwalk

<img width="297" height="250" alt="catwalk-header" src="https://github.com/user-attachments/assets/8fa4e312-97f1-43dc-899e-1dc0518be5dd" />

A database for [_Crush_](https://github.com/charmbracelet/crush)-compatible models. This project has been ported from Go to Node.js and runs on the [Bun](https://bun.sh/) runtime.

Is there a provider you’d like to see in Crush? Is there an existing model that needs an update? This is a community-supported project and we welcome and encourge contributions.

## Getting Started

This project is built with Bun, a fast JavaScript all-in-one toolkit.

### Installation

To install the dependencies, run:

```bash
bun install
```

### Running the HTTP Server

The server provides a list of AI provider configurations via a JSON API.

To start the server, run:
```bash
bun start
```
The server will start on `http://localhost:8080`. The main endpoint is `/providers`.

### Generating Provider Configuration

This repository includes a script to fetch the latest model configurations from OpenRouter.

To run the script, use:
```bash
bun run generate-config
```
This will update the `config/openrouter.json` file.

### Running Tests

This project uses `bun:test` for testing. To run the test suite, use:
```bash
bun test
```

## Whatcha think?

We’d love to hear your thoughts on this project. Need help? We gotchu. You can find us on:

- [Twitter](https://twitter.com/charmcli)
- [Discord](https://charm.land/discord)
- [Slack](https://charm.land/slack)
- [The Fediverse](https://mastodon.social/@charmcli)


## License

[MIT](https://github.com/charmbracelet/catwalk/raw/main/LICENSE)

---

Part of [Charm](https://charm.land).

<a href="https://charm.land/"><img alt="The Charm logo" width="400" src="https://stuff.charm.sh/charm-banner-next.jpg" /></a>

<!--prettier-ignore-->
Charm热爱开源 • Charm loves open source
