# JHA Design

JHA Design is a design language for building sleek, intuitive, powerful, and performant web apps.

## Quick start

Several quick start options are available for using JHA Design in your app: 

- [Download the latest release.](https://github.com/Banno/jha-design/releases)
- Clone the repo: `git clone https://github.com/Banno/jha-design.git`.
- Install with [Bower](http://bower.io): `bower install --save-dev git@github.com:Banno/jha-design.git`.

### What's included

Within the download you'll find the following directories and files:

```
jha-design/
├── css/
│   ├── style.min.css
├── img/
│   ├── apple-touch-icon.png
│   ├── icons.svg
│   ├── ...
└── js/
    ├── icons.js
    └── ...
```

# Bugs and feature requests

Have a bug or feature request? Please [open a new issue](https://github.com/Banno/jha-design/issues/new).

# Documentation

[JHA Design Docs](https://jha-design.herokuapp.com)

# Compiling CSS

## Installation

First you'll need [Node.js](https://nodejs.org/) and [Yarn](https://classic.yarnpkg.com/).

Once you have Node.js and Yarn, `cd` to this directory and run:

```
yarn install
yarn build
```

`yarn install` downloads the developer dependencies needed for building this project. `yarn build` compiles Sass, minifies JS and SVGs, generates the icon sprite, and copies assets into `dist/`.


## Contributing

Pull requests, please.
