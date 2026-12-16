DCA.domains.push({
id:'images', n:2, name:'Images and registry', w:20,
why:'Dockerfiles, layers, image housekeeping, tags and registries. Very hands-on and very learnable: many questions are about exact instruction behaviour.',
obj:[
'Describe Dockerfile options (ADD, COPY, VOLUME, EXPOSE, ENTRYPOINT and others)',
'Show the main parts of a Dockerfile',
'Give examples of how to create an efficient image with a Dockerfile',
'Use CLI commands such as list, delete, prune and rmi to manage images',
'Inspect images and report specific attributes using filter and format',
'Demonstrate tagging an image',
'Use a registry to store an image',
'Display the layers of a Docker image',
'Apply a file to create a Docker image',
'Modify an image to a single layer',
'Describe how image layers work',
'Deploy a registry',
'Configure a registry',
'Log in to a registry',
'Use search in a registry',
'Push an image to a registry',
'Sign an image in a registry',
'Pull and delete images from a registry'
],
learn:[
{l:'Basics', t:'Anatomy of a Dockerfile', h:`
<p>A Dockerfile is a recipe. Each instruction runs in order, and the result is an image.</p>
<pre># syntax=docker/dockerfile:1
FROM python:3.12-slim                 # base image: always first (only ARG may come before it)
LABEL org.opencontainers.image.authors="team@example.com"
ENV PYTHONUNBUFFERED=1                # stays in the image and running containers
ARG APP_VERSION=dev                   # build time only: docker build --build-arg APP_VERSION=1.2
WORKDIR /app                          # creates the folder and cds into it
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN useradd -r app && chown -R app /app
USER app                              # do not run as root
EXPOSE 8000                           # documentation only; does not publish
HEALTHCHECK --interval=30s --timeout=3s CMD python -c "import urllib.request;urllib.request.urlopen('http://localhost:8000/health')"
VOLUME /app/data                      # mount point; creates an anonymous volume at run time
ENTRYPOINT ["gunicorn"]
CMD ["-b", "0.0.0.0:8000", "app:app"]</pre>
<pre>docker build -t myapp:1.0 .           # the dot is the build context sent to the builder
docker build -t myapp:1.0 -t myapp:latest -f docker/Dockerfile.prod --build-arg APP_VERSION=1.0 .</pre>`},
{l:'Basics', t:'Instruction reference', h:`
<table class="stack"><thead><tr><th>Instruction</th><th>What to remember</th></tr></thead><tbody>
<tr><td>FROM</td><td>Starts a build stage. <code>FROM scratch</code> means an empty image. <code>FROM golang AS build</code> names a stage.</td></tr>
<tr><td>RUN</td><td>Runs a command at build time and commits a new layer. Shell form <code>RUN apt-get update</code> uses <code>/bin/sh -c</code>; exec form <code>RUN ["apt-get","update"]</code> runs without a shell.</td></tr>
<tr><td>CMD</td><td>Default command or default arguments. Only the <b>last</b> CMD counts. Replaced by anything after the image name in <code>docker run</code>.</td></tr>
<tr><td>ENTRYPOINT</td><td>The executable that always runs. Run arguments are <b>appended</b> to it (exec form). Override only with <code>docker run --entrypoint</code>.</td></tr>
<tr><td>COPY</td><td>Copies files from the build context (or <code>--from=stage</code>). Supports <code>--chown</code> and <code>--chmod</code>.</td></tr>
<tr><td>ADD</td><td>Like COPY, plus: fetches remote URLs and <b>auto-extracts local tar archives</b>. Remote archives are not extracted. Prefer COPY unless you need these.</td></tr>
<tr><td>ENV</td><td>Environment variables in the image and in containers. Override with <code>docker run -e</code>.</td></tr>
<tr><td>ARG</td><td>Build-time variable, not present in the running container. An ARG before FROM can only be used in FROM lines.</td></tr>
<tr><td>WORKDIR</td><td>Sets the working directory for later instructions and the container; created if missing.</td></tr>
<tr><td>EXPOSE</td><td>Documents a port. Publish with <code>-p</code>; <code>-P</code> publishes all exposed ports to random host ports.</td></tr>
<tr><td>VOLUME</td><td>Declares a mount point; Docker creates an anonymous volume there for every container. Changes made to that path by later RUN instructions are discarded.</td></tr>
<tr><td>USER</td><td>User (and group) for later RUN, CMD and ENTRYPOINT.</td></tr>
<tr><td>LABEL</td><td>Key-value metadata. Replaces the deprecated MAINTAINER.</td></tr>
<tr><td>HEALTHCHECK</td><td>Command that reports healthy (exit 0) or unhealthy (exit 1). Defaults: interval 30s, timeout 30s, retries 3. <code>HEALTHCHECK NONE</code> disables an inherited one.</td></tr>
<tr><td>SHELL, STOPSIGNAL, ONBUILD</td><td>Change the default shell; signal sent by <code>docker stop</code>; instructions that run when another image builds FROM this one.</td></tr>
</tbody></table>`},
{l:'Core', t:'CMD and ENTRYPOINT together', h:`
<table class="stack"><thead><tr><th>Dockerfile</th><th>docker run img</th><th>docker run img google.com</th></tr></thead><tbody>
<tr><td><code>CMD ["ping","localhost"]</code></td><td>ping localhost</td><td>google.com (replaces the whole CMD, and fails)</td></tr>
<tr><td><code>ENTRYPOINT ["ping"]</code><br><code>CMD ["localhost"]</code></td><td>ping localhost</td><td>ping google.com</td></tr>
<tr><td><code>ENTRYPOINT ping localhost</code> (shell form)</td><td>/bin/sh -c "ping localhost"</td><td>ping localhost (arguments ignored)</td></tr>
</tbody></table>
<p>Exec form (JSON array) is preferred for ENTRYPOINT and CMD: your process becomes PID 1 and receives SIGTERM from <code>docker stop</code>. In shell form, PID 1 is <code>/bin/sh</code>, which does not pass signals on, so the container is killed after the 10-second timeout.</p>`},
{l:'Core', t:'How layers work', h:`
<p>Every <code>RUN</code>, <code>COPY</code> and <code>ADD</code> adds a <b>filesystem layer</b>. Other instructions only change metadata (they appear in history as 0B). Layers are read-only, content-addressed (sha256) and <b>shared</b> between images: ten images based on <code>ubuntu:24.04</code> store its layers once.</p>
<p>When a container starts, the storage driver (overlay2) stacks the image layers as read-only <b>lower</b> directories and adds one writable <b>upper</b> layer. Reading a file finds the topmost copy. Changing a file <b>copies it up</b> into the writable layer first (copy-on-write). Deleting a file adds a <b>whiteout</b>: the file is hidden, but it still takes space in the lower layer.</p>
<pre>docker image history nginx:1.27            # one line per layer, with the instruction that made it
docker image history --no-trunc --format '{{.CreatedBy}} {{.Size}}' nginx:1.27
docker image inspect -f '{{json .RootFS.Layers}}' nginx:1.27</pre>
<p>That is why <code>RUN apt-get install ... </code> followed by a separate <code>RUN rm -rf /var/lib/apt/lists/*</code> does not shrink the image: the files are still in the earlier layer.</p>`},
{l:'Core', t:'Efficient images', h:`
<ul>
<li><b>Small base</b>: <code>alpine</code>, <code>-slim</code> variants, distroless, or <code>scratch</code> for static binaries.</li>
<li><b>Multi-stage builds</b>: compile in a big image, copy only the result into a small one.</li>
<li><b>Combine and clean in one RUN</b>: <code>RUN apt-get update &amp;&amp; apt-get install -y --no-install-recommends curl &amp;&amp; rm -rf /var/lib/apt/lists/*</code></li>
<li><b>Order for the cache</b>: things that change rarely first (dependencies), things that change often last (source code). Once a layer changes, every layer after it is rebuilt.</li>
<li><b>.dockerignore</b>: keep <code>.git</code>, <code>node_modules</code>, logs and secrets out of the context. Smaller context, faster builds, no leaks.</li>
<li>Pin versions (<code>FROM node:20.11-alpine</code>), run as a non-root USER, one main process per container.</li>
</ul>
<pre># multi-stage: about 1 GB build image, about 10 MB final image
FROM golang:1.22 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /out/app .

FROM gcr.io/distroless/static
COPY --from=build /out/app /app
USER nonroot
ENTRYPOINT ["/app"]</pre>
<p><code>docker build --target build .</code> stops at the named stage, useful for running tests.</p>`},
{l:'Core', t:'Managing images from the CLI', h:`
<pre>docker image ls                          # same as docker images
docker image ls -a                       # include intermediate images
docker image ls -q                       # IDs only
docker image ls --digests
docker image ls --filter dangling=true   # untagged images, shown as none:none
docker image ls --filter reference='nginx:1.*'
docker image ls --filter before=nginx:1.27 --filter label=team=web
docker image ls --format '{{.Repository}}:{{.Tag}}\\t{{.Size}}'
docker image rm nginx:1.26               # same as docker rmi
docker image prune                       # dangling images only
docker image prune -a                    # every image not used by a container
docker image prune -a --filter until=168h
docker system df                         # disk use summary</pre>
<ul>
<li>If an image has several tags, <code>docker rmi repo:tag</code> only <b>untags</b> it. The layers go when the last tag goes.</li>
<li>An image used by any container, even a stopped one, cannot be removed without <code>-f</code>.</li>
<li><b>Dangling</b> means no tag (often an old build after you rebuilt with the same tag). <b>Unused</b> means no container uses it.</li>
</ul>`},
{l:'Core', t:'Tags, IDs and digests', h:`
<pre>docker tag myapp:1.0 registry.example.com:5000/team/myapp:1.0
docker tag myapp:1.0 myorg/myapp:latest</pre>
<ul>
<li>A <b>tag</b> is a movable pointer. Many tags can point to one image (same IMAGE ID). <code>latest</code> is only the default tag name, not "newest".</li>
<li>The <b>image ID</b> is the sha256 of the image's config.</li>
<li>The <b>digest</b> (<code>sha256:...</code> in <code>RepoDigests</code>) is the hash of the manifest in a registry. It is immutable: <code>docker pull nginx@sha256:abc...</code> always gives the same bytes.</li>
<li>To push anywhere other than Docker Hub, the tag must start with the registry host (and port).</li>
</ul>`},
{l:'Core', t:'Flattening an image to one layer', h:`
<pre># 1. export a container's filesystem and import it as a new image
docker create --name tmp myapp:1.0
docker export tmp | docker import --change 'CMD ["/app"]' - myapp:flat
docker image history myapp:flat          # one layer

# 2. or a multi-stage build that copies everything onto scratch
FROM myapp:1.0 AS src
FROM scratch
COPY --from=src / /
CMD ["/app"]</pre>
<p><b>save/load</b> keeps an image's layers, tags and history (<code>docker save -o app.tar myapp:1.0</code>, <code>docker load -i app.tar</code>). <b>export/import</b> works on a <b>container</b>, flattens it to one layer and loses metadata such as CMD, ENV and EXPOSE unless you add them back with <code>--change</code>. <code>docker commit</code> turns a container into an image by adding a layer on top; it does not flatten.</p>`},
{l:'Core', t:'Registries: login, push, pull, search', h:`
<pre>docker login                              # Docker Hub
docker login registry.example.com         # credentials saved to ~/.docker/config.json
docker push registry.example.com/team/myapp:1.0
docker push --all-tags registry.example.com/team/myapp
docker pull registry.example.com/team/myapp:1.0
docker pull --platform linux/arm64 nginx
docker search --filter is-official=true --filter stars=100 --limit 10 nginx
docker logout registry.example.com</pre>
<ul>
<li>Without a credential helper (<code>credsStore</code>), the password is stored only base64-encoded in config.json.</li>
<li><code>docker search</code> queries Docker Hub by default. The open-source registry has no search; use its API instead: <code>curl https://registry.example.com/v2/_catalog</code> and <code>/v2/team/myapp/tags/list</code>. DTR/MSR has search in its UI and API.</li>
<li>Pushing sends only the layers the registry does not already have ("Layer already exists").</li>
</ul>`},
{l:'Advanced', t:'Deploying and configuring your own registry', h:`
<pre># simplest registry, data on the host
docker run -d -p 5000:5000 --restart=always --name registry \\
  -v /srv/registry:/var/lib/registry registry:2
docker tag alpine localhost:5000/alpine && docker push localhost:5000/alpine

# with TLS and basic authentication
mkdir auth && docker run --rm --entrypoint htpasswd httpd:2 -Bbn alice example > auth/htpasswd
docker run -d -p 443:443 --restart=always --name registry \\
  -v /srv/certs:/certs -v "$(pwd)"/auth:/auth -v /srv/registry:/var/lib/registry \\
  -e REGISTRY_HTTP_ADDR=0.0.0.0:443 \\
  -e REGISTRY_HTTP_TLS_CERTIFICATE=/certs/domain.crt \\
  -e REGISTRY_HTTP_TLS_KEY=/certs/domain.key \\
  -e REGISTRY_AUTH=htpasswd -e REGISTRY_AUTH_HTPASSWD_REALM="Registry Realm" \\
  -e REGISTRY_AUTH_HTPASSWD_PATH=/auth/htpasswd \\
  registry:2</pre>
<ul>
<li>Configure with a <code>config.yml</code> (for registry:2 at <code>/etc/docker/registry/config.yml</code>) or with <code>REGISTRY_</code> environment variables that override it. Storage back ends include filesystem, S3, Azure, GCS and Swift.</li>
<li>The engine refuses plain HTTP registries except on localhost. Either use TLS (and trust a private CA by copying it to <code>/etc/docker/certs.d/registry.example.com:5000/ca.crt</code>) or, for labs only, add <code>"insecure-registries": ["myhost:5000"]</code> to daemon.json and restart Docker.</li>
<li>Deleting is off by default. Enable with <code>REGISTRY_STORAGE_DELETE_ENABLED=true</code>, delete a manifest by digest through the API (<code>DELETE /v2/NAME/manifests/DIGEST</code>), then reclaim space with <code>registry garbage-collect /etc/docker/registry/config.yml</code>, ideally while the registry is read-only.</li>
</ul>`},
{l:'Advanced', t:'DTR / MSR: the enterprise registry', h:`
<ul>
<li>Repositories live under a user or organisation: <code>dtr.example.com/engineering/api:2.1</code>. By default a repository must be created (UI or API) before you can push to it, unless "create repository on push" is enabled.</li>
<li><b>Single sign-on</b> with UCP/MKE: same users, teams and organisations; access per repository (read-only, read-write, admin) and per team.</li>
<li><b>Image scanning</b> against a CVE database, on push or on demand; results per layer and component.</li>
<li><b>Immutable tags</b> stop a tag from being overwritten.</li>
<li><b>Promotion policies</b> copy an image to another repository when it meets rules (for example zero critical vulnerabilities, tag matches <code>release-*</code>).</li>
<li><b>Mirroring</b> (push or pull) between registries, <b>webhooks</b> on events, <b>tag pruning</b> policies, and scheduled <b>garbage collection</b>.</li>
<li>High availability: 3 or more replicas on UCP worker nodes, plus shared image storage (object storage such as S3, or NFS).</li>
</ul>`},
{l:'Advanced', t:'Signing images', h:`
<p>Docker Content Trust (DCT) uses Notary to sign image tags. With it on, the client only pushes signed tags and only pulls or runs signed ones.</p>
<pre>export DOCKER_CONTENT_TRUST=1
docker push registry.example.com/team/app:1.0      # signs; first time asks for root and repository passphrases
docker trust inspect --pretty registry.example.com/team/app:1.0
docker trust key generate alice                    # creates alice.pub and a private key
docker trust signer add --key alice.pub alice registry.example.com/team/app
docker trust sign registry.example.com/team/app:1.0
docker trust revoke registry.example.com/team/app:1.0</pre>
<p>With DTR, you load the private key from your UCP client bundle as a delegation key: <code>docker trust key load key.pem --name alice</code>, then <code>docker trust signer add --key cert.pem alice dtr.example.com/team/app</code>. Keys: <b>root</b> (keep offline), <b>targets</b> (repository), <b>snapshot</b>, <b>timestamp</b> (held by the Notary server) and <b>delegation</b> keys for people or CI. More in Domain 5.</p>`}
],
scen:[
{t:'A 1.2 GB Node.js image', s:'A team\'s image takes 8 minutes to push and is mostly build tooling and dev dependencies.', d:'Multi-stage build: install and build in <code>node:20</code>, then copy only <code>dist/</code> and production <code>node_modules</code> into <code>node:20-alpine</code>. Add a .dockerignore for <code>node_modules</code> and <code>.git</code>. Copy <code>package*.json</code> and install before copying the source so code changes do not bust the dependency cache.'},
{t:'Air-gapped factory network', s:'Servers on a factory floor have no internet but need images.', d:'Run a private <code>registry:2</code> inside the network. Outside, <code>docker save</code> the images to a tar file, carry it in, <code>docker load</code>, retag for the internal registry and push. Or set up DTR/MSR mirroring from a connected registry if policy allows.'},
{t:'Disk full on a build server', s:'The CI runner\'s disk fills up every week.', d:'<code>docker system df</code> shows where space goes. Schedule <code>docker image prune -a --filter until=72h</code> and <code>docker builder prune</code>. Old tags piling up in the registry are cleaned with DTR tag pruning plus garbage collection.'},
{t:'Who changed the production image?', s:'Auditors want proof that only the release pipeline can produce images that run in production.', d:'Sign images in CI with a delegation key, enable content trust, and in UCP/MKE turn on "run only signed images" requiring a signature from the CI team. Make release tags immutable in DTR.'},
{t:'Security gate before release', s:'Security wants no image with critical CVEs promoted to the production repository.', d:'Enable scan on push in DTR/MSR and a promotion policy from <code>team/app-dev</code> to <code>team/app-prod</code> with the rule "critical vulnerabilities equal 0".'}
],
labs:[
{t:'Write, build and shrink an image', g:'Learn instructions, caching and multi-stage builds. 40 minutes.', s:`
<ol class="steps">
<li>Create <code>app.py</code> that prints "hello" and a Dockerfile with <code>FROM python:3.12</code>, <code>COPY</code>, <code>CMD</code>. Build it and check its size with <code>docker image ls</code>.</li>
<li>Change the base to <code>python:3.12-slim</code> and compare the size.</li>
<li>Build twice in a row; note "CACHED" steps. Edit <code>app.py</code> and build again: which steps rebuild?</li>
<li><pre>docker image history myapp:1.0</pre> Match each line to a Dockerfile instruction.</li>
<li>Rewrite with ENTRYPOINT and CMD, and try <code>docker run myapp</code>, <code>docker run myapp other-arg</code> and <code>docker run --entrypoint sh -it myapp</code>.</li>
<li>Add <code>ADD archive.tar.gz /opt/</code> with a small tar file and confirm it was extracted.</li>
</ol>`},
{t:'Image housekeeping with filter and format', g:'15 minutes.', s:`
<ol class="steps">
<li>Pull <code>nginx:1.26</code>, <code>nginx:1.27</code>, <code>alpine</code>. Tag alpine twice.</li>
<li><pre>docker image ls --filter reference='nginx*' --format '{{.Repository}}:{{.Tag}} {{.ID}}'
docker image inspect -f '{{.Os}}/{{.Architecture}} {{.Config.Cmd}}' nginx:1.27</pre></li>
<li>Rebuild your lab image with the same tag after a change, then list dangling images and prune them.</li>
<li>Remove one alpine tag with <code>docker rmi</code> and see "Untagged" instead of "Deleted".</li>
<li><pre>docker system df -v</pre></li>
</ol>`},
{t:'Run a private registry with TLS and a password', g:'Self-signed certificate, htpasswd. 40 minutes.', s:`
<ol class="steps">
<li>Create a certificate for <code>myregistry.local</code>: <pre>mkdir -p certs
openssl req -newkey rsa:4096 -nodes -sha256 -keyout certs/domain.key -x509 -days 365 \\
  -subj "/CN=myregistry.local" -addext "subjectAltName=DNS:myregistry.local" -out certs/domain.crt</pre></li>
<li>Add <code>127.0.0.1 myregistry.local</code> to <code>/etc/hosts</code>. Create the htpasswd file and start the registry with the TLS and auth variables from the notes (adjust paths).</li>
<li>Trust the certificate: <pre>sudo mkdir -p /etc/docker/certs.d/myregistry.local
sudo cp certs/domain.crt /etc/docker/certs.d/myregistry.local/ca.crt</pre></li>
<li><pre>docker login myregistry.local
docker tag alpine myregistry.local/tools/alpine:1
docker push myregistry.local/tools/alpine:1
curl -u alice:example --cacert certs/domain.crt https://myregistry.local/v2/_catalog</pre></li>
<li>Remove the local image and pull it back from your registry.</li>
</ol>`},
{t:'Flatten and move an image', g:'save/load versus export/import. 15 minutes.', s:`
<ol class="steps">
<li><pre>docker save -o nginx.tar nginx:1.27 && docker rmi nginx:1.27 && docker load -i nginx.tar
docker image history nginx:1.27      # all layers still there</pre></li>
<li><pre>docker create --name t nginx:1.27
docker export t | docker import --change 'CMD ["nginx","-g","daemon off;"]' - nginx:flat
docker image history nginx:flat      # one layer
docker run -d -p 8081:80 nginx:flat</pre></li>
</ol>`}
],
traps:[
'EXPOSE does not publish a port. Only <code>-p</code> or <code>-P</code> at run time does.',
'ADD extracts local tar archives but not archives downloaded from a URL.',
'Only the last CMD in a Dockerfile takes effect. Arguments after the image name replace CMD, not ENTRYPOINT.',
'ARG values are not available in the running container; ENV values are.',
'Deleting files in a later RUN does not make the image smaller.',
'<code>docker image prune</code> removes only dangling images; add <code>-a</code> for all unused.',
'save/load works on images and keeps layers; export/import works on containers and flattens.',
'The engine refuses an HTTP registry unless it is in insecure-registries (localhost excepted).',
'In /etc/docker/certs.d, <code>ca.crt</code> is a CA, <code>client.cert</code> a client certificate, <code>client.key</code> its key. The engine treats .crt files as CAs.',
'<code>docker search</code> does not work against the plain open-source registry.',
'<code>latest</code> is just a default tag name; it is not updated automatically.'
],
qs:[
{q:'Which instruction must normally be the first in a Dockerfile?', o:['RUN','FROM','WORKDIR','LABEL'], a:1, e:'FROM starts the build. Only ARG (and parser directives or comments) may come before it.'},
{q:'A Dockerfile contains <code>EXPOSE 80</code>. You run <code>docker run -d myimg</code>. Can you reach port 80 from another machine through the host IP?', o:['Yes, EXPOSE publishes the port','No, EXPOSE only documents the port; you must publish it with -p or -P','Yes, but only on IPv6','Only if the image also has a HEALTHCHECK'], a:1, e:'EXPOSE is metadata. -P publishes every exposed port to a random host port.'},
{q:'Which statements about ADD are true? (Choose two.)', o:['It can download files from a URL','It automatically extracts a local .tar.gz into the destination','It automatically extracts a .tar.gz downloaded from a URL','It is always preferred over COPY'], a:[0,1], e:'ADD extracts only local archives; remote ones are copied as files. COPY is preferred when you do not need ADD\'s extras.'},
{q:'<code>ENTRYPOINT ["echo","hello"]</code> and <code>CMD ["world"]</code>. What does <code>docker run img docker</code> print?', o:['hello world','hello docker','docker','world docker'], a:1, e:'Run arguments replace CMD and are appended to the exec-form ENTRYPOINT.'},
{q:'How do you override an image\'s ENTRYPOINT at run time?', o:['docker run --entrypoint /bin/sh img','docker run img --entrypoint /bin/sh','docker run --cmd /bin/sh img','It cannot be overridden'], a:0, e:'<code>--entrypoint</code> must come before the image name.'},
{q:'Which instruction defines a variable that exists only during the build?', o:['ENV','ARG','LABEL','SHELL'], a:1, e:'ARG is set with --build-arg and is not in the final container environment.'},
{q:'Which instructions create new filesystem layers? (Choose three.)', o:['RUN','COPY','ADD','ENV','EXPOSE'], a:[0,1,2], e:'RUN, COPY and ADD change the filesystem. ENV, EXPOSE, CMD and similar only change metadata.'},
{q:'Why does putting <code>RUN rm -rf /tmp/big</code> on its own line not reduce image size?', o:['rm is not allowed in Dockerfiles','The files remain in the earlier layer; the new layer only hides them','The build cache ignores rm','Layers are compressed anyway'], a:1, e:'Clean up in the same RUN that created the files, or use multi-stage builds.'},
{q:'Which technique produces the smallest final image for a compiled application?', o:['Use --squash on every build','A multi-stage build that copies only the binary into a minimal base','Add more RUN instructions','Use ADD instead of COPY'], a:1, e:'Multi-stage builds leave compilers and sources behind in the build stage.'},
{q:'You edit only your source code. Which Dockerfile order gives the best cache reuse?', o:['COPY . . then RUN npm install','COPY package*.json ./ then RUN npm install, then COPY . .','RUN npm install then FROM node','The order does not matter'], a:1, e:'Dependencies are reinstalled only when the package files change.'},
{q:'What is a dangling image?', o:['An image used by a stopped container','An image with no tag (shown as none:none)','An image pulled more than 30 days ago','A base image'], a:1, e:'Dangling images usually appear when you rebuild with an existing tag.'},
{q:'Which command removes all images not used by any container?', o:['docker image prune','docker image prune -a','docker rmi --unused','docker image clean'], a:1, e:'Without -a, prune removes only dangling images.'},
{q:'<code>alpine:latest</code> and <code>mytools:1</code> point to the same image. What does <code>docker rmi mytools:1</code> do?', o:['Deletes the image and both tags','Removes only the mytools:1 tag','Fails because the image has two tags','Deletes alpine:latest too'], a:1, e:'It prints "Untagged". The image remains while another tag references it.'},
{q:'Which command lists only nginx images, showing repository and tag?', o:['docker image ls --filter reference=nginx --format \'{{.Repository}}:{{.Tag}}\'','docker image ls nginx --pretty','docker image grep nginx','docker image ls --only nginx --columns repo,tag'], a:0, e:'Filters narrow the list; --format uses Go templates.'},
{q:'Which command shows each layer of an image and the instruction that created it?', o:['docker image history','docker image layers','docker inspect --layers','docker image tree'], a:0, e:'<code>docker image history</code> (add --no-trunc for full commands).'},
{q:'You want to push <code>app:1.0</code> to <code>reg.corp.com:5000</code> in the "web" namespace. What do you do first?', o:['docker tag app:1.0 reg.corp.com:5000/web/app:1.0','docker push --registry reg.corp.com:5000 app:1.0','docker commit app:1.0 reg.corp.com:5000','docker login --namespace web'], a:0, e:'The registry host must be part of the image name before you push.'},
{q:'Which command flattens a container\'s filesystem into a single-layer image?', o:['docker export then docker import','docker save then docker load','docker commit --flatten','docker build --single-layer'], a:0, e:'export/import flattens and drops history and metadata. save/load keeps layers.'},
{q:'Which command starts the open-source registry on port 5000 with data kept on the host?', o:['docker run -d -p 5000:5000 -v /srv/reg:/var/lib/registry registry:2','docker registry start --port 5000','docker run -d -p 5000:5000 docker/dtr','docker service create registry --port 5000 --storage local'], a:0, e:'The registry image stores data in /var/lib/registry.'},
{q:'Your daemon refuses to push to <code>http://lab:5000</code> with "server gave HTTP response to HTTPS client". What fixes it for a lab?', o:['Add "insecure-registries": ["lab:5000"] to daemon.json and restart Docker','Use docker push --insecure','Set DOCKER_CONTENT_TRUST=0','Log in with --http'], a:0, e:'For production, use TLS instead and trust the CA in /etc/docker/certs.d.'},
{q:'Where do you place a private CA certificate so the engine trusts <code>reg.corp.com:5000</code>?', o:['/etc/docker/certs.d/reg.corp.com:5000/ca.crt','/var/lib/docker/certs/reg.corp.com.pem','~/.docker/ca.pem only','/etc/ssl/registry.crt'], a:0, e:'One folder per registry host:port under /etc/docker/certs.d. No restart needed.'},
{q:'Where does <code>docker login</code> store credentials if no credential helper is set?', o:['~/.docker/config.json, base64-encoded','/etc/docker/daemon.json','/var/lib/docker/auth','In the registry only'], a:0, e:'Use a credential helper (credsStore) to avoid plain base64 passwords.'},
{q:'Which command shows only official images in Docker Hub search results?', o:['docker search --filter is-official=true nginx','docker search --official nginx','docker search nginx --verified','docker hub search nginx --official'], a:0, e:'Other filters: stars=N.'},
{q:'With <code>DOCKER_CONTENT_TRUST=1</code> set, what happens on <code>docker pull</code> of an unsigned tag?', o:['It is pulled with a warning','It is refused','It is signed automatically','It pulls the latest signed tag instead'], a:1, e:'With content trust on, pull, run, create and build refuse unsigned tags, and push signs the tag it uploads. Pulling by digest is still allowed.'},
{q:'In a plain registry:2, which steps actually free disk space after an image is no longer needed? (Choose two.)', o:['Delete the manifest through the API (with deletes enabled)','Run the registry garbage-collect command','Run docker image prune on the client','Run docker rmi with the registry name'], a:[0,1], e:'Deleting the manifest unlinks it; garbage collection removes unreferenced blobs.'}
],
ch:[
{t:'Write a Dockerfile for a static website in ./site served by nginx, running a health check every 30 seconds, and labelled with version 1.0.', s:`<pre>FROM nginx:1.27-alpine
LABEL version="1.0"
COPY site/ /usr/share/nginx/html/
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost/ || exit 1
EXPOSE 80</pre><pre>docker build -t site:1.0 .
docker run -d -p 8080:80 --name site site:1.0
docker inspect -f '{{.State.Health.Status}}' site</pre>`},
{t:'Print the OS, architecture, exposed ports and default command of nginx:1.27 in one line.', s:`<pre>docker image inspect -f '{{.Os}}/{{.Architecture}} {{json .Config.ExposedPorts}} {{json .Config.Cmd}}' nginx:1.27</pre>`},
{t:'Remove every dangling image and every image created more than 7 days ago that no container uses.', s:`<pre>docker image prune -f
docker image prune -a -f --filter until=168h</pre>`},
{t:'Copy the image app:2.0 to a server that has no network access to any registry, keeping all layers and the tag.', s:`<pre>docker save -o app-2.0.tar app:2.0
# copy the file (scp, USB)
docker load -i app-2.0.tar</pre>`},
{t:'Push nginx:1.27 to a registry at reg.lab:5000 under the name web/nginx with tags 1.27 and stable, then list the tags through the registry API.', s:`<pre>docker tag nginx:1.27 reg.lab:5000/web/nginx:1.27
docker tag nginx:1.27 reg.lab:5000/web/nginx:stable
docker push --all-tags reg.lab:5000/web/nginx
curl https://reg.lab:5000/v2/web/nginx/tags/list</pre>`},
{t:'Sign and push reg.lab:5000/web/nginx:1.27 with content trust, add a signer called ci, and show who signed it.', s:`<pre>export DOCKER_CONTENT_TRUST=1
docker trust key generate ci
docker trust signer add --key ci.pub ci reg.lab:5000/web/nginx
docker trust sign reg.lab:5000/web/nginx:1.27
docker trust inspect --pretty reg.lab:5000/web/nginx:1.27</pre><p>You need a Notary server for that registry (DTR/MSR has one built in; Docker Hub uses notary.docker.io).</p>`}
]
});
