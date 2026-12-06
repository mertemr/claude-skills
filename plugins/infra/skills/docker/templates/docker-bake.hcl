# docker buildx bake          -> the runtime image for the host architecture, loaded locally
# docker buildx bake release  -> what CI pushes; CI adds --set '*.platform=linux/<arch>' per runner
# Cache settings are passed by CI on the command line, not kept here.

variable "REGISTRY" { default = "" }
variable "IMAGE"    { default = "app" }
variable "TAG"      { default = "local" }   # never "latest": an unset tag must not overwrite one
variable "REPO"     { default = "owner/app" } # github.repository, for the source label

function "ref" {
  params = [tag]
  result = REGISTRY == "" ? "${IMAGE}:${tag}" : "${REGISTRY}/${IMAGE}:${tag}"
}

target "base" {
  context    = "."
  dockerfile = "Dockerfile"
  target     = "runtime"
  # Each Dockerfile mounts only the ids it uses; the others are simply unread.
  secret     = ["id=GIT_TOKEN,env=GIT_TOKEN", "id=NPM_TOKEN,env=NPM_TOKEN"]
  labels = {
    "org.opencontainers.image.source"   = "https://github.com/${REPO}"
    "org.opencontainers.image.revision" = TAG
  }
}

target "default" {
  inherits = ["base"]
  tags     = [ref(TAG)]
  output   = ["type=docker"]
}

target "release" {
  inherits = ["base"]
  tags     = [ref(TAG)]
  output   = ["type=registry"]
}
