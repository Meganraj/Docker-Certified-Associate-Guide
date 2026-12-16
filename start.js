window.DCA = { domains: [] };

DCA.start = `
<h2 id="how">How to use this guide</h2>
<p>Work through one domain at a time in this order. Every domain page has the same seven parts, and your ticks and answers are remembered in this browser.</p>
<div class="steprow">
  <div><b>Read</b>The official objectives, then the notes from basics to advanced.</div>
  <div><b>Picture it</b>Real-world scenarios show why each feature exists.</div>
  <div><b>Type it</b>Hands-on labs. Run every command yourself; do not just read them.</div>
  <div><b>Avoid traps</b>The details examiners like to twist.</div>
  <div><b>Test</b>Practice questions with explanations, then practical challenges.</div>
  <div><b>Simulate</b>The 55-question mock exam, timed, in DOMC style.</div>
</div>

<h2 id="exam">The exam at a glance</h2>
<p>The Docker Certified Associate (DCA) exam is run by Mirantis, which bought Docker's enterprise business in 2019. Prep sites commonly report this format:</p>
<table class="stack"><thead><tr><th>Item</th><th>Commonly reported</th><th>What it means for you</th></tr></thead><tbody>
<tr><td>Questions</td><td>55 (about 13 multiple choice and 42 DOMC)</td><td>About 1.6 minutes per question. Speed matters.</td></tr>
<tr><td>Time</td><td>90 minutes</td><td>Do the mock exam with the timer on at least twice.</td></tr>
<tr><td>Delivery</td><td>Online, remotely proctored</td><td>Clean desk, webcam, ID. Test your setup the day before.</td></tr>
<tr><td>Price</td><td>About $195 to $199</td><td>Retakes are paid; sites report a waiting period of about 14 days.</td></tr>
<tr><td>Passing score</td><td>Not officially published</td><td>Aim for 80% or more on the mock exam before booking.</td></tr>
</tbody></table>
<p class="note">Sources: KodeKloud's DCA exam notes and blog, and several practice-test listings. They disagree in places, so confirm on the official Mirantis certification page before booking.</p>

<h3>What DOMC is, and how to beat it</h3>
<p><b>Discrete Option Multiple Choice</b> shows the question, then <em>one</em> answer option at a time. For each option you click <b>Yes</b> (this is correct) or <b>No</b>. You cannot see the other options to compare, and you usually cannot go back.</p>
<ul>
<li>The question can end early: say Yes to a wrong option, or No to the right one, and it is over and marked wrong.</li>
<li>Elimination does not work. You must know whether <em>this</em> statement is true on its own.</li>
<li>Exact syntax matters: <code>docker service scale web=5</code> is valid, <code>docker service scale web 5</code> is not.</li>
<li>Read every word. "Always", "only" and "by default" usually decide the answer.</li>
<li>Practise in this guide's mock exam with <b>DOMC simulation</b> switched on.</li>
</ul>

<h2 id="plan">A six-week plan</h2>
<p>About 6 to 8 hours a week. Spend time in proportion to the domain weights, and finish each week with that domain's questions.</p>
<div class="plan">
<div class="r"><b>Week 1</b><div><b>Docker from zero</b> (below), then <a href="#images">Domain 2: Images and registry</a>. Build ten images of your own. You cannot understand anything else without images and containers.</div></div>
<div class="r"><b>Week 2</b><div><a href="#install">Domain 3: Installation and configuration</a> and <a href="#storage">Domain 6: Storage</a>. Install Docker on a Linux VM by hand, change the logging driver, break and fix daemon.json.</div></div>
<div class="r"><b>Week 3</b><div><a href="#orchestration">Domain 1: Orchestration</a>, part one: swarm, services, scaling, placement, rolling updates.</div></div>
<div class="r"><b>Week 4</b><div>Domain 1, part two: stacks, quorum, backups, troubleshooting, Kubernetes basics. Re-do every Domain 1 question you got wrong.</div></div>
<div class="r"><b>Week 5</b><div><a href="#networking">Domain 4: Networking</a> and <a href="#security">Domain 5: Security</a>. Overlay networks, routing mesh, secrets, content trust, RBAC and client bundles.</div></div>
<div class="r"><b>Week 6</b><div><a href="#mock">Mock exams</a> (both modes), the <a href="#cheatsheet">cheat sheet</a>, and every question marked wrong. Book the exam when you score 80% or more twice in a row.</div></div>
</div>

<h2 id="lab">Set up your practice lab</h2>
<div class="grid2">
<div class="card"><h4>Option 1: Docker Desktop</h4><p>Easiest for a beginner on Windows or Mac. A single node is enough for Domains 2, 3 (partly), 4 and 6, and even a one-node swarm. It also includes a one-click Kubernetes cluster for the Kubernetes objectives.</p></div>
<div class="card"><h4>Option 2: Play with Docker</h4><p>Free browser labs at <a href="https://labs.play-with-docker.com">labs.play-with-docker.com</a>. Add several nodes in seconds and build a real multi-node swarm. Sessions last about four hours, so save your notes elsewhere.</p></div>
<div class="card"><h4>Option 3: Three Linux VMs (best)</h4><p>Closest to the exam. Use Multipass, VirtualBox or a cloud free tier. Install Docker by hand on each one, which also covers Domain 3.</p>
<pre>multipass launch --name node1 --cpus 2 --memory 2G --disk 15G
multipass launch --name node2 --cpus 2 --memory 2G --disk 15G
multipass launch --name node3 --cpus 2 --memory 2G --disk 15G
multipass shell node1</pre></div>
<div class="card"><h4>Mirantis MKE and MSR (UCP and DTR)</h4><p>The enterprise products need a trial licence and powerful machines. The exam asks about them mostly conceptually: roles, client bundles, backups, scanning, HA. Read the notes here and the Mirantis docs; hands-on is a bonus, not a must.</p></div>
</div>

<h2 id="zero">Docker from zero</h2>
<h3><span class="lvl">Basics</span>What problem does Docker solve?</h3>
<p>"It works on my machine" happens because apps depend on a particular OS, libraries, runtime versions and configuration. Docker packages the app <b>together with everything it needs</b> into an <b>image</b>. Any machine with Docker runs that image the same way, as a <b>container</b>.</p>
<table class="stack"><thead><tr><th>Virtual machine</th><th>Container</th></tr></thead><tbody>
<tr><td>Virtualises hardware; each VM boots a full guest OS with its own kernel</td><td>Virtualises the OS; containers share the host's kernel</td></tr>
<tr><td>Gigabytes, minutes to start</td><td>Megabytes, starts in about a second</td></tr>
<tr><td>Strong isolation through the hypervisor</td><td>Isolation through kernel <b>namespaces</b> (what a process can see) and <b>cgroups</b> (what it can use)</td></tr>
</tbody></table>
<p>A container is just a normal Linux process with walls around it. That is why a Linux container needs a Linux kernel; Docker Desktop on Windows and Mac quietly runs a small Linux VM for you.</p>

<h3><span class="lvl">Basics</span>The three nouns: image, container, registry</h3>
<ul>
<li><b>Image</b>: a read-only template made of stacked <b>layers</b> (a base OS, then your packages, then your code). Like a class in programming.</li>
<li><b>Container</b>: a running (or stopped) instance of an image, plus a thin <b>writable layer</b> on top. Like an object made from the class. Delete the container and the writable layer is gone.</li>
<li><b>Registry</b>: a server that stores images. Docker Hub (<code>docker.io</code>) is the default. Companies run private registries (Mirantis Secure Registry, formerly DTR, or Harbor, ECR, ACR and others).</li>
</ul>
<p>Image names look like <code>[registry[:port]/][namespace/]repository[:tag]</code>. If you leave parts out, Docker fills in defaults: <code>nginx</code> means <code>docker.io/library/nginx:latest</code>.</p>

<h3><span class="lvl">Basics</span>How the pieces talk</h3>
<div class="arch"><span>docker CLI</span><em>REST API over /var/run/docker.sock →</em><span>dockerd</span><em>→</em><span>containerd</span><em>→</em><span>containerd-shim + runc</span><em>→</em><span>your container</span></div>
<ul>
<li>The <b>client</b> (<code>docker</code>) only sends API requests. It can talk to a remote daemon (TCP port 2376 with TLS, or SSH).</li>
<li><b>dockerd</b> is the daemon: it manages images, networks, volumes, swarm.</li>
<li><b>containerd</b> manages the container lifecycle; <b>runc</b> is the low-level OCI runtime that actually creates the namespaces and cgroups, then exits. The shim keeps the container running even if dockerd restarts.</li>
</ul>

<h3><span class="lvl">Basics</span>Your first commands</h3>
<pre>docker version                      # client and server versions; proves the daemon is reachable
docker info                         # storage driver, logging driver, swarm state, and more
docker run hello-world              # pull the image if missing, create a container, start it
docker run -d --name web -p 8080:80 nginx   # detached, named, host port 8080 to container port 80
docker ps                           # running containers (add -a for stopped ones too)
docker logs -f web                  # follow the container's output
docker exec -it web sh              # open a shell inside the running container
docker stop web                     # SIGTERM, then SIGKILL after 10 seconds
docker start web
docker rm -f web                    # force remove (stop and delete)
docker run --rm -it alpine sh       # throwaway container, deleted when you exit</pre>
<p><code>docker run</code> = <code>docker pull</code> (if needed) + <code>docker create</code> + <code>docker start</code>. To leave an attached container without stopping it, press <b>Ctrl+P then Ctrl+Q</b>.</p>

<h3><span class="lvl">Core</span>Container lifecycle and restart policies</h3>
<p>States: <b>created → running → paused → exited (stopped) → removed</b>. <code>docker pause</code> freezes the processes using the cgroup freezer; <code>docker kill</code> sends SIGKILL immediately (or the signal you pass with <code>-s</code>).</p>
<table class="stack"><thead><tr><th>--restart</th><th>Behaviour</th></tr></thead><tbody>
<tr><td><code>no</code></td><td>Default. Never restart automatically.</td></tr>
<tr><td><code>on-failure[:5]</code></td><td>Restart only if it exits with a non-zero code, optionally at most 5 times.</td></tr>
<tr><td><code>always</code></td><td>Always restart; also starts again when the daemon starts, even if you had stopped it manually before the daemon restart.</td></tr>
<tr><td><code>unless-stopped</code></td><td>Like always, but not if you stopped it manually before the daemon restarted.</td></tr>
</tbody></table>

<h3><span class="lvl">Core</span>Limiting resources (cgroups in action)</h3>
<pre>docker run -d --name api --memory 512m --memory-reservation 256m --cpus 1.5 --pids-limit 200 myapi:1.0
docker stats            # live CPU, memory, network and block I/O per container
docker update --memory 1g --memory-swap 1g api   # change limits on a running container</pre>
<p>If a container goes over its memory limit, the kernel's OOM killer kills it and <code>docker inspect</code> shows <code>"OOMKilled": true</code>. <code>--cpu-shares</code> (default 1024) is only a relative weight that matters when the CPU is busy; <code>--cpus</code> is a hard cap.</p>

<h3><span class="lvl">Core</span>Old names, new names</h3>
<p>The exam was written in the Docker Enterprise era and still uses the old product names. Know both.</p>
<table class="stack"><thead><tr><th>Exam name (old)</th><th>Name today</th><th>What it is</th></tr></thead><tbody>
<tr><td>Docker Engine – Enterprise (Docker EE)</td><td>Mirantis Container Runtime (MCR)</td><td>The Docker engine with enterprise support and FIPS options</td></tr>
<tr><td>UCP: Universal Control Plane</td><td>MKE: Mirantis Kubernetes Engine</td><td>Web UI, RBAC, LDAP and client bundles for Swarm and Kubernetes clusters</td></tr>
<tr><td>DTR: Docker Trusted Registry</td><td>MSR: Mirantis Secure Registry</td><td>Private registry with image scanning, signing, promotion and mirroring</td></tr>
<tr><td>HTTP routing mesh / Interlock</td><td>Interlock (MKE layer 7 routing), or ingress controllers</td><td>Host-name based (L7) load balancing</td></tr>
<tr><td>Docker Content Trust (Notary)</td><td>Still in the engine; being phased out in favour of Sigstore and Notation</td><td>Image signing and verification</td></tr>
</tbody></table>
`;

DCA.cheat = `
<h2 id="cs-c" style="margin-top:0">Containers</h2>
<div class="scroll"><table class="stack"><thead><tr><th>Command</th><th>What it does</th></tr></thead><tbody>
<tr><td><code>docker run -d -p 8080:80 --name web nginx</code></td><td>Run detached, publish port, name it</td></tr>
<tr><td><code>docker run --rm -it alpine sh</code></td><td>Interactive throwaway container</td></tr>
<tr><td><code>docker ps -a -q --filter status=exited</code></td><td>IDs of all stopped containers</td></tr>
<tr><td><code>docker exec -it web sh</code></td><td>Shell into a running container</td></tr>
<tr><td><code>docker logs -f --tail 50 web</code></td><td>Follow the last 50 log lines</td></tr>
<tr><td><code>docker inspect -f '{{.State.Status}}' web</code></td><td>One field from the inspect JSON</td></tr>
<tr><td><code>docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' web</code></td><td>Container IP address(es)</td></tr>
<tr><td><code>docker port web</code></td><td>Published port mappings</td></tr>
<tr><td><code>docker cp web:/etc/nginx/nginx.conf .</code></td><td>Copy files out of (or into) a container</td></tr>
<tr><td><code>docker container prune</code></td><td>Delete all stopped containers</td></tr>
<tr><td><code>docker stats</code> / <code>docker top web</code></td><td>Live resource use / processes</td></tr>
</tbody></table></div>

<h2 id="cs-i">Images and registries</h2>
<div class="scroll"><table class="stack"><thead><tr><th>Command</th><th>What it does</th></tr></thead><tbody>
<tr><td><code>docker build -t app:1.0 -f Dockerfile .</code></td><td>Build from a Dockerfile; the dot is the build context</td></tr>
<tr><td><code>docker build --target build --build-arg V=2 --no-cache .</code></td><td>Stop at a stage, pass a build arg, ignore cache</td></tr>
<tr><td><code>docker image ls --filter dangling=true</code></td><td>Untagged (dangling) images</td></tr>
<tr><td><code>docker image ls --format '{{.Repository}}:{{.Tag}} {{.Size}}'</code></td><td>Custom output with Go templates</td></tr>
<tr><td><code>docker image history --no-trunc app:1.0</code></td><td>Layers and the instruction that made each</td></tr>
<tr><td><code>docker image inspect -f '{{json .RootFS.Layers}}' app:1.0</code></td><td>Layer digests</td></tr>
<tr><td><code>docker tag app:1.0 reg.example.com:5000/team/app:1.0</code></td><td>Add a tag that points to a registry</td></tr>
<tr><td><code>docker login reg.example.com</code> / <code>docker logout</code></td><td>Authenticate; credentials go to ~/.docker/config.json</td></tr>
<tr><td><code>docker push reg.example.com:5000/team/app:1.0</code></td><td>Upload layers and manifest</td></tr>
<tr><td><code>docker search --filter is-official=true --limit 5 nginx</code></td><td>Search Docker Hub</td></tr>
<tr><td><code>docker save -o app.tar app:1.0</code> / <code>docker load -i app.tar</code></td><td>Image to tar and back (keeps layers and tags)</td></tr>
<tr><td><code>docker export web | docker import - app:flat</code></td><td>Flatten a container's filesystem into a one-layer image</td></tr>
<tr><td><code>docker image prune -a</code> / <code>docker system prune -a --volumes</code></td><td>Remove unused images / everything unused</td></tr>
<tr><td><code>docker system df -v</code></td><td>Disk use by images, containers, volumes, build cache</td></tr>
</tbody></table></div>

<h2 id="cs-s">Swarm, services and stacks</h2>
<div class="scroll"><table class="stack"><thead><tr><th>Command</th><th>What it does</th></tr></thead><tbody>
<tr><td><code>docker swarm init --advertise-addr 10.0.0.11</code></td><td>Create a swarm; this node is the leader</td></tr>
<tr><td><code>docker swarm join-token worker</code> (or <code>manager</code>)</td><td>Show the join command</td></tr>
<tr><td><code>docker swarm join-token --rotate worker</code></td><td>Invalidate the old worker token</td></tr>
<tr><td><code>docker swarm update --autolock=true</code> / <code>docker swarm unlock</code></td><td>Lock managers' keys at rest / unlock after restart</td></tr>
<tr><td><code>docker swarm init --force-new-cluster</code></td><td>Recover from lost quorum on a surviving manager</td></tr>
<tr><td><code>docker node ls</code> / <code>docker node promote node2</code></td><td>List nodes (managers only) / make a manager</td></tr>
<tr><td><code>docker node update --availability drain node3</code></td><td>Move tasks off a node for maintenance</td></tr>
<tr><td><code>docker node update --label-add disk=ssd node2</code></td><td>Label a node for placement</td></tr>
<tr><td><code>docker service create --name web --replicas 3 -p 8080:80 nginx</code></td><td>Replicated service with routing mesh port</td></tr>
<tr><td><code>docker service create --mode global --name agent img</code></td><td>One task on every node</td></tr>
<tr><td><code>docker service create --constraint node.labels.disk==ssd ...</code></td><td>Place only on matching nodes</td></tr>
<tr><td><code>docker service scale web=5</code></td><td>Change replica count (also <code>update --replicas</code>)</td></tr>
<tr><td><code>docker service update --image nginx:1.27 --update-parallelism 2 --update-delay 10s web</code></td><td>Rolling update</td></tr>
<tr><td><code>docker service rollback web</code></td><td>Return to the previous spec</td></tr>
<tr><td><code>docker service ps --no-trunc web</code></td><td>Tasks and full error messages</td></tr>
<tr><td><code>docker service inspect --pretty web</code></td><td>Readable service spec</td></tr>
<tr><td><code>docker stack deploy -c stack.yml shop</code></td><td>Deploy or update a stack from a compose file</td></tr>
<tr><td><code>docker stack services shop</code> / <code>docker stack ps shop</code> / <code>docker stack rm shop</code></td><td>Inspect or remove a stack</td></tr>
</tbody></table></div>

<h2 id="cs-n">Networks, volumes, secrets</h2>
<div class="scroll"><table class="stack"><thead><tr><th>Command</th><th>What it does</th></tr></thead><tbody>
<tr><td><code>docker network create -d bridge --subnet 10.10.0.0/24 devnet</code></td><td>User-defined bridge with DNS by name</td></tr>
<tr><td><code>docker network create -d overlay --attachable --opt encrypted appnet</code></td><td>Multi-host network, usable by plain containers, IPsec</td></tr>
<tr><td><code>docker network create -d macvlan --subnet 192.168.1.0/24 --gateway 192.168.1.1 -o parent=eth0 lan</code></td><td>Containers get their own LAN IP and MAC</td></tr>
<tr><td><code>docker network connect devnet web</code></td><td>Attach a running container</td></tr>
<tr><td><code>docker run --dns 10.0.0.2 --add-host db:10.0.0.9 ...</code></td><td>Custom DNS server / extra hosts entry</td></tr>
<tr><td><code>docker volume create data</code> / <code>docker volume prune</code></td><td>Create / remove unused volumes</td></tr>
<tr><td><code>docker run --mount type=volume,src=data,dst=/var/lib/mysql ...</code></td><td>Named volume</td></tr>
<tr><td><code>docker run --mount type=bind,src=/srv/conf,dst=/conf,readonly ...</code></td><td>Read-only bind mount</td></tr>
<tr><td><code>docker run --mount type=tmpfs,dst=/cache ...</code></td><td>In-memory mount</td></tr>
<tr><td><code>printf 's3cret' | docker secret create db_pass -</code></td><td>Create a secret from stdin</td></tr>
<tr><td><code>docker service create --secret db_pass ...</code></td><td>Appears at /run/secrets/db_pass</td></tr>
<tr><td><code>export DOCKER_CONTENT_TRUST=1</code></td><td>Only signed images for push, pull, run, build</td></tr>
</tbody></table></div>

<h2 id="cs-k">Kubernetes essentials</h2>
<div class="scroll"><table class="stack"><thead><tr><th>Command</th><th>What it does</th></tr></thead><tbody>
<tr><td><code>kubectl apply -f deploy.yaml</code></td><td>Create or update from YAML</td></tr>
<tr><td><code>kubectl get pods -o wide</code> / <code>kubectl describe pod web-abc</code></td><td>List pods / events and details</td></tr>
<tr><td><code>kubectl create deployment web --image=nginx --replicas=3</code></td><td>Deployment imperatively</td></tr>
<tr><td><code>kubectl scale deployment web --replicas=5</code></td><td>Scale</td></tr>
<tr><td><code>kubectl set image deployment/web nginx=nginx:1.27</code></td><td>Rolling update</td></tr>
<tr><td><code>kubectl rollout undo deployment/web</code></td><td>Roll back</td></tr>
<tr><td><code>kubectl expose deployment web --port=80 --type=NodePort</code></td><td>Service in front of pods</td></tr>
<tr><td><code>kubectl create configmap cfg --from-literal=MODE=prod</code></td><td>Non-secret configuration</td></tr>
<tr><td><code>kubectl create secret generic db --from-literal=password=s3cret</code></td><td>Secret (base64-encoded, not encrypted by default)</td></tr>
</tbody></table></div>

<h2 id="cs-p">Ports to remember</h2>
<div class="scroll"><table class="stack"><thead><tr><th>Port</th><th>Used for</th></tr></thead><tbody>
<tr><td>2375 / 2376 TCP</td><td>Docker API unencrypted (never expose) / with TLS</td></tr>
<tr><td>2377 TCP</td><td>Swarm cluster management (to managers)</td></tr>
<tr><td>7946 TCP and UDP</td><td>Node gossip and container network discovery</td></tr>
<tr><td>4789 UDP</td><td>Overlay network data (VXLAN)</td></tr>
<tr><td>IP protocol 50 (ESP)</td><td>Encrypted overlay traffic (IPsec)</td></tr>
<tr><td>443 TCP</td><td>UCP/MKE web UI and API; DTR/MSR</td></tr>
<tr><td>6443 TCP</td><td>Kubernetes API server</td></tr>
<tr><td>5000 TCP</td><td>Usual port for the open-source registry image</td></tr>
<tr><td>30000–32767</td><td>Kubernetes NodePort range</td></tr>
</tbody></table></div>
`;
