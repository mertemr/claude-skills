# Compose for local work

Compose runs things on a developer machine or a single self-managed host; production runs on the
runtime in `../../../references/stack.md`. Template: `templates/compose.yaml`.

## Shape

One `compose.yaml`. Settings every service shares live in an `x-service` extension and are merged in
with `<<: *service`; a stack too big for one file splits into `compose.<area>.yaml` files listed
under `include:`. Each service has a profile with its own name, and `COMPOSE_PROFILES` in `.env`
picks what starts; a dependency lists the profiles of the services that need it.

## Values

- **Versions, tags and ports are required** (`${POSTGRES_TAG:?set it in .env}`): a missing value
  stops `docker compose config` instead of quietly pulling `latest` or binding a default port.
  `.env.example` holds working values and is the only `.env*` file committed.
- **Ports bind to `127.0.0.1`.** A port open on all interfaces belongs only on a host whose firewall
  is meant to expose it.
- **Secrets never sit in compose or `.env`.** Either the service lists the variable name alone under
  `environment:` and the stack starts inside the secret manager's *run with secrets* command, or the
  secret manager writes a file that the service reads through a `*_FILE` variable or a compose
  `secrets:` entry.

## Lifecycle

- Long-running services have a health check using a tool already in the image, with
  `start_interval` so a fast start is seen quickly.
- `depends_on` waits on a condition: `service_healthy` for servers, `service_completed_successfully`
  for one-off jobs. Migrations, seeds and asset builds are such jobs — the app's image with another
  command and `restart: "no"`.
- Logs rotate and memory is capped in the shared settings, so a noisy service cannot fill the disk or
  starve the rest.
- Named volumes, not host paths, in anything another machine will run.

## Several services from published images

To run many services while changing one, each service uses its published image by tag, and only the
one being worked on switches to `build:` pointing at its checkout. The tags in `.env.example` are real
ones, bumped on purpose. The registry login comes from the cloud CLI (`references/ci.md` names the
role CI uses; locally it is the developer's own profile).

`docker compose config -q` with `.env.example` copied to `.env` must pass; the check script does that.
