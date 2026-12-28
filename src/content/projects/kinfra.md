---
title: 'Kinfra'
description: 'A self-hosted deployment tool for Git-driven deployments and automated networking.'
repo: 'https://github.com/kylecarey2/kinfra'
release: 'https://github.com/kylecarey2/kinfra/releases'
tags: ['go', 'docker', 'caddy', 'systemd']
featured: true
date: 2026-12-16
---

# About

Kinfra is a deployment tool I built for the Docker Compose apps I host on an Oracle Cloud VM. When I merge a pull request on GitHub, Kinfra picks up the change and deploys it on the same server I was already using. I don't have to log in and rebuild the app myself.

Read [how I built it](/blogs/building-kinfra) or checkout the [GitHub repo](https://github.com/kylecarey2/kinfra) for more details.

# Process

Before Kinfra, I'd zip up a project, upload it to the server, and log in to rebuild the app by hand. It was easy to lose track of which version was live. Sometimes I'd put off a small fix to [Kygle](https://kygle.xyz) because getting it onto the server was more work than writing the fix.

Adding a new app was worse. I'd spend 30–45 minutes making sure I'd zip up the right files, update Nginx to send traffic to the new app, setting up HTTPS, and tacking the app onto the Compose file on the server. The apps had separate GitHub repos, but on the server they all depended on the same Compose file and proxy config.

I looked at Coolify, Dokku, and GitHub Actions. A full platform felt like more than I needed for a few low-traffic apps on one server, but a script that just rebuilt containers would still leave me wiring up Docker networks and editing the proxy myself. I wanted each app to carry its own deployment settings without changing how I ran it locally.

## Deployments

Each app has a `kinfra.yaml` that tells Kinfra which GitHub branch to watch and which Compose file to run. A systemd timer runs `kinfra sync` about two minutes after the previous run finishes. Sync reads the latest commit on each branch without downloading the whole repo. If that version is already deployed, Kinfra leaves the app alone. Otherwise, it fetches that exact commit, validates the Compose config, and waits for the containers to start before updating the routes.

![How Kinfra checks GitHub and deploys changes](../../../public/images/projects/kinfra/deploy.png)

One detail I wanted to work was what happens if I start a deploy by hand while sync is already building. Without a lock, the second process could swap out the files the first build is using. Kinfra also tracks the commit it tried separately from the last one it deployed successfully. If an update fails, `kinfra status` can still tell me what last succeeded, and sync moves on to the next app.

## Networking

Networking is something I knew could save a lot of time with. Kygle has a frontend that serves the site and a backend that handles searches, but they share one domain. Caddy sends `/api` and anything under it to the backend, and the rest of the site to the frontend. Kinfra generates those routes from `kinfra.yaml`; Caddy handles HTTPS and sends requests to the right container.

Kinfra also generates a Compose override, an extra file used only on the server. It connects the frontend and backend to a shared Docker network so Caddy can reach them without either service needing its own public port. Each app keeps its own network, and I don't have to change the Compose file I use locally.

![How Caddy sends public requests to the right app](../../../public/images/projects/kinfra/network.png)

When I want to put another app online, I point its domain at the server and describe where requests should go in that app's `kinfra.yaml`. I don't have to edit the server's proxy config by hand. And if the app doesn't need visitors at all, like a crawler that runs in the background, I can leave that part of the config out.

# Solution

I still use the same server and run my apps the same way on my laptop. Once a repo is set up, I can add it to Kinfra and deploy it with one command. The biggest improvement for me is that a small fix to Kygle is just a small fix again. I don't have to set aside time to get it onto the server and ensure nothing was broken (including other apps).

You can find the source and setup instructions on [GitHub](https://github.com/kylecarey2/kinfra).

# Tech Stack

- CLI: Go + Cobra
- Source and deployments: Git + Docker Compose
- Reverse proxy and HTTPS: Caddy
- Scheduling: systemd
