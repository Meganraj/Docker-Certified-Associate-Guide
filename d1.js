DCA.domains.push({
id:'orchestration', n:1, name:'Orchestration', w:25,
why:'The biggest domain. Swarm mode, services, stacks, quorum, placement and updates, plus Kubernetes basics. If you master one domain, make it this one.',
obj:[
'Complete the setup of a swarm mode cluster, with managers and worker nodes',
'Extend the instructions to run individual containers into running services under swarm',
'Describe the importance of quorum in a swarm cluster',
'Describe the difference between running a container and running a service',
'Interpret the output of "docker inspect" commands',
'Convert an application deployment into a stack file using a YAML compose file with "docker stack deploy"',
'Manipulate a running stack of services',
'Describe and demonstrate orchestration activities',
'Increase the number of replicas',
'Add networks and publish ports',
'Mount volumes',
'Run replicated and global services',
'Apply node labels to demonstrate placement of tasks',
'Use templates with "docker service create"',
'Identify the steps needed to troubleshoot a service not deploying',
'Describe how a Dockerized application communicates with legacy systems',
'Deploy containerized workloads as Kubernetes pods and deployments',
'Provide configuration to Kubernetes pods using ConfigMaps and Secrets'
],
learn:[
{l:'Basics', t:'Why orchestration exists', h:`
<p>Running one container on your laptop is easy. Running 40 containers across 10 servers, keeping them alive when a server dies, updating them without downtime and letting them find each other is not. An <b>orchestrator</b> does that for you. You describe the <b>desired state</b> ("3 copies of nginx:1.27 on port 80") and it keeps the <b>actual state</b> matching it, forever.</p>
<p>Docker has a built-in orchestrator called <b>swarm mode</b> (built on SwarmKit). The exam also covers basic <b>Kubernetes</b>, because UCP/MKE runs both.</p>`},
{l:'Basics', t:'Swarm vocabulary', h:`
<table class="stack"><thead><tr><th>Term</th><th>Meaning</th></tr></thead><tbody>
<tr><td>Node</td><td>A Docker engine that is part of the swarm.</td></tr>
<tr><td>Manager</td><td>Keeps cluster state with the Raft algorithm, schedules tasks, serves the swarm API. Managers also run tasks by default.</td></tr>
<tr><td>Leader</td><td>The one manager that makes Raft decisions at a time. Others forward requests to it.</td></tr>
<tr><td>Worker</td><td>Only runs tasks. Cannot run <code>docker node ls</code> or <code>docker service create</code>.</td></tr>
<tr><td>Service</td><td>The definition of what you want: image, replicas, ports, networks, update policy.</td></tr>
<tr><td>Task</td><td>One scheduled slot of a service; carries exactly one container. The atomic unit of scheduling.</td></tr>
<tr><td>Stack</td><td>A group of services (plus networks, volumes, secrets, configs) deployed from one compose file.</td></tr>
</tbody></table>`},
{l:'Basics', t:'Building a swarm', h:`
<pre># on node1 (becomes manager and leader)
docker swarm init --advertise-addr 10.0.0.11

# prints a join command; you can show it again any time:
docker swarm join-token worker
docker swarm join-token manager

# on node2 and node3
docker swarm join --token SWMTKN-1-xxxx 10.0.0.11:2377

# back on a manager
docker node ls</pre>
<p>The token decides the role: the worker token makes a worker, the manager token makes a manager. Open these ports between nodes: <b>2377/tcp</b> (cluster management), <b>7946/tcp+udp</b> (gossip), <b>4789/udp</b> (overlay VXLAN data).</p>
<p>Change roles later with <code>docker node promote node2</code> and <code>docker node demote node2</code>. A node leaves with <code>docker swarm leave</code> (a manager needs <code>--force</code>); then remove it from the list on a manager with <code>docker node rm node3</code>.</p>`},
{l:'Core', t:'Quorum: the most tested idea in this domain', h:`
<p>Managers use <b>Raft consensus</b>. Any change to cluster state needs a <b>majority</b> of managers to agree. That majority is the <b>quorum</b> = floor(N/2) + 1.</p>
<table class="stack"><thead><tr><th>Managers</th><th>Quorum</th><th>Can lose</th></tr></thead><tbody>
<tr><td>1</td><td>1</td><td>0</td></tr><tr><td>2</td><td>2</td><td>0 (worse than 1!)</td></tr>
<tr><td>3</td><td>2</td><td>1</td></tr><tr><td>4</td><td>3</td><td>1</td></tr>
<tr><td>5</td><td>3</td><td>2</td></tr><tr><td>6</td><td>4</td><td>2</td></tr>
<tr><td>7</td><td>4</td><td>3</td></tr></tbody></table>
<ul>
<li>Fault tolerance = (N − 1) / 2, rounded down. Use an <b>odd</b> number: an even number adds no tolerance and more chances to split.</li>
<li>Docker recommends at most <b>7</b> managers; more slows down every write.</li>
<li>Spread managers across failure zones: 3 zones with 5 managers split 2-2-1 survive the loss of any one zone.</li>
<li><b>If quorum is lost</b>: running tasks keep running, but you cannot create, update or scale services, nor add or remove nodes. Fix it by bringing managers back, or on a surviving manager run <code>docker swarm init --force-new-cluster --advertise-addr IP</code>, which keeps the state and makes a new single-manager cluster. Then promote new managers.</li>
<li>To keep managers dedicated to management, drain them: <code>docker node update --availability drain manager1</code>.</li>
</ul>`},
{l:'Core', t:'Container versus service', h:`
<table class="stack"><thead><tr><th>docker run (container)</th><th>docker service create (service)</th></tr></thead><tbody>
<tr><td>One container on the host where you ran it</td><td>Desired state for the whole swarm; tasks scheduled on any suitable node</td></tr>
<tr><td>If the host dies, the container is gone</td><td>Failed tasks are replaced with new tasks on healthy nodes</td></tr>
<tr><td>No built-in scaling or rolling updates</td><td><code>scale</code>, <code>update</code>, <code>rollback</code> with policies</td></tr>
<tr><td>Port published on one host</td><td>Port published on every node through the routing mesh</td></tr>
<tr><td>Can use secrets only through compose files, as bind mounts</td><td>Native swarm secrets and configs</td></tr>
</tbody></table>
<p>Turning a container into a service usually maps one to one: <code>docker run -d -p 80:80 -e MODE=prod --name web nginx</code> becomes <code>docker service create -p 80:80 -e MODE=prod --name web --replicas 3 nginx</code>. Watch the flag differences: <code>-v</code> becomes <code>--mount</code>, <code>--restart</code> becomes <code>--restart-condition</code>, <code>--memory</code> becomes <code>--limit-memory</code>.</p>
<p>A task never moves. If a node fails, the orchestrator creates a <b>new</b> task (new ID, new container) elsewhere, and the old one shows as Shutdown or Failed in <code>docker service ps</code>.</p>`},
{l:'Core', t:'Working with services', h:`
<pre>docker service create --name web --replicas 3 -p 8080:80 --network appnet \\
  --mount type=volume,src=webdata,dst=/usr/share/nginx/html nginx:1.27
docker service ls                    # REPLICAS column: running/desired
docker service ps web                # tasks, node, current state, errors
docker service logs -f web           # logs from all tasks together
docker service inspect --pretty web
docker service scale web=6           # or: docker service update --replicas 6 web
docker service scale web=6 api=3     # several at once
docker service update --publish-add 8443:443 --network-add backend web
docker service rm web</pre>
<p><b>Replicated</b> mode (default) runs the number of tasks you ask for. <b>Global</b> mode (<code>--mode global</code>) runs exactly one task on every node that meets the constraints, including nodes that join later: ideal for monitoring agents, log shippers and security scanners. You cannot <code>scale</code> a global service. Docker 20.10 added <code>replicated-job</code> and <code>global-job</code> modes for tasks that run to completion.</p>`},
{l:'Core', t:'Placement: constraints, labels, preferences', h:`
<pre>docker node update --label-add zone=east --label-add disk=ssd node2
docker service create --name db --constraint node.labels.disk==ssd \\
  --constraint node.role==worker postgres:16
docker service create --name web --replicas 6 --placement-pref spread=node.labels.zone nginx
docker service create --name cache --replicas 4 --replicas-max-per-node 1 redis</pre>
<ul>
<li>Constraint attributes: <code>node.id</code>, <code>node.hostname</code>, <code>node.role</code>, <code>node.platform.os</code>, <code>node.platform.arch</code>, <code>node.labels.*</code>, <code>engine.labels.*</code>. Operators are <code>==</code> and <code>!=</code>.</li>
<li>Several constraints are combined with AND; all must match.</li>
<li><b>Node labels</b> are set by managers and trusted. <b>Engine labels</b> are set in a node's own daemon.json, so a compromised worker could fake them. Prefer node labels for security-sensitive placement.</li>
<li><code>--placement-pref spread=...</code> spreads tasks evenly across label values, but it is a preference, not a rule.</li>
<li>If no node matches, tasks stay <b>Pending</b> forever. Nothing errors loudly; you must look at <code>docker service ps</code>.</li>
<li><code>--reserve-memory</code> and <code>--reserve-cpu</code> are used for scheduling decisions; <code>--limit-memory</code> and <code>--limit-cpu</code> cap the container at run time.</li>
</ul>`},
{l:'Core', t:'Templates in docker service create', h:`
<p>Some flags accept Go templates, filled in per task: <b>--hostname</b>, <b>--mount</b>, <b>--env</b> (and labels on the container).</p>
<pre>docker service create --name web --replicas 3 \\
  --hostname "{{.Node.Hostname}}-{{.Service.Name}}-{{.Task.Slot}}" \\
  --env NODE_ID="{{.Node.ID}}" nginx</pre>
<p>Placeholders: <code>.Service.ID</code>, <code>.Service.Name</code>, <code>.Service.Labels</code>, <code>.Node.ID</code>, <code>.Node.Hostname</code>, <code>.Node.Platform.OS</code>, <code>.Node.Platform.Architecture</code>, <code>.Task.ID</code>, <code>.Task.Name</code>, <code>.Task.Slot</code>.</p>`},
{l:'Core', t:'Rolling updates and rollback', h:`
<pre>docker service create --name web --replicas 6 \\
  --update-parallelism 2 --update-delay 10s \\
  --update-failure-action rollback --update-order start-first \\
  --update-monitor 30s --update-max-failure-ratio 0.2 nginx:1.26
docker service update --image nginx:1.27 web
docker service rollback web          # same as: docker service update --rollback web
docker service update --force web    # restart every task, also rebalances after nodes come back</pre>
<ul>
<li>Defaults: parallelism 1, delay 0s, failure action <b>pause</b>, order <b>stop-first</b>.</li>
<li><code>start-first</code> starts the new task before stopping the old one (brief overlap, no capacity drop).</li>
<li>Swarm does <b>not</b> automatically rebalance running tasks onto a node that rejoins or is newly added. New or replaced tasks go there; use <code>--force</code> to redistribute now.</li>
<li>A container <code>HEALTHCHECK</code> matters: a task is only "running" for the update logic once it is healthy.</li>
</ul>`},
{l:'Core', t:'Reading docker inspect output', h:`
<p><code>docker inspect</code> returns a JSON array. Use <code>--format</code> (or <code>-f</code>) with Go templates to pull out fields, and <code>--pretty</code> for services and nodes.</p>
<pre>docker inspect -f '{{.State.Status}} {{.State.ExitCode}} {{.State.OOMKilled}}' web
docker inspect -f '{{.HostConfig.RestartPolicy.Name}}' web
docker inspect -f '{{json .Mounts}}' web
docker service inspect -f '{{.Spec.Mode.Replicated.Replicas}}' web
docker service inspect -f '{{.Spec.TaskTemplate.ContainerSpec.Image}}' web
docker service inspect -f '{{json .Endpoint.Ports}}' web
docker node inspect -f '{{.Spec.Availability}} {{.Status.State}} {{.ManagerStatus.Leader}}' node1</pre>
<p>Learn the shape: containers have <code>State</code>, <code>Config</code> (from the image and run flags), <code>HostConfig</code> (resources, ports, restart), <code>NetworkSettings</code>, <code>Mounts</code>. Services have <code>Spec</code> (what you asked for), <code>Endpoint</code> (VIPs and ports) and <code>UpdateStatus</code>.</p>`},
{l:'Core', t:'Stacks: compose files for the swarm', h:`
<pre>version: "3.8"
services:
  web:
    image: myorg/web:1.4
    ports: ["80:8080"]
    networks: [front, back]
    deploy:
      replicas: 4
      placement:
        constraints: [node.role == worker]
      resources:
        limits: {cpus: "0.5", memory: 256M}
      update_config: {parallelism: 2, delay: 10s, order: start-first}
      restart_policy: {condition: on-failure, max_attempts: 3}
  db:
    image: postgres:16
    volumes: [dbdata:/var/lib/postgresql/data]
    networks: [back]
    secrets: [db_pass]
    environment:
      POSTGRES_PASSWORD_FILE: /run/secrets/db_pass
    deploy:
      placement:
        constraints: [node.labels.disk == ssd]
networks:
  front: {}
  back: {driver: overlay, internal: true}
volumes:
  dbdata: {}
secrets:
  db_pass: {external: true}</pre>
<pre>docker stack deploy -c stack.yml shop   # create, and later update with the same command
docker stack ls
docker stack services shop              # shop_web, shop_db
docker stack ps shop
docker stack rm shop</pre>
<ul>
<li>Everything is prefixed with the stack name: <code>shop_web</code>, <code>shop_back</code>. A network called <code>shop_default</code> (overlay) is created if a service names none.</li>
<li><code>build:</code> is <b>ignored</b> by stack deploy; images must already be in a registry. <code>container_name</code>, <code>links</code> and <code>depends_on</code> are also ignored or unsupported.</li>
<li>The <code>deploy:</code> key only matters to swarm. To change a running stack, edit the file and run <code>docker stack deploy</code> again.</li>
<li><code>docker stack deploy</code> runs only on a manager.</li>
</ul>`},
{l:'Core', t:'Configs', h:`
<p>Configs are like secrets but for non-sensitive files (nginx.conf, app.properties). They are mounted into the container's filesystem (default path <code>/config-name</code>), not into a RAM disk, and are not treated as secret.</p>
<pre>docker config create nginx_conf ./nginx.conf
docker service create --name web --config source=nginx_conf,target=/etc/nginx/nginx.conf nginx</pre>
<p>Like secrets, configs are immutable: create <code>nginx_conf_v2</code> and update the service with <code>--config-rm</code> and <code>--config-add</code>.</p>`},
{l:'Advanced', t:'Troubleshooting a service that will not deploy', h:`
<ol class="steps">
<li><code>docker service ls</code>: is REPLICAS 0/3?</li>
<li><code>docker service ps --no-trunc web</code>: read the ERROR and CURRENT STATE columns.</li>
<li>Match the message to the cause:
<ul>
<li><b>Pending</b> with "no suitable node": constraints match no node, all nodes are drained or paused, or a host-mode port is already taken on every node.</li>
<li><b>Pending</b> with "insufficient resources": reservations bigger than any node's free CPU or memory.</li>
<li><b>Rejected</b> with "No such image": wrong name or tag, or a private registry without <code>--with-registry-auth</code>.</li>
<li><b>Failed</b> or constant restarts: the app itself crashes. Check <code>docker service logs</code>, then the container with <code>docker inspect</code> on the node.</li>
</ul></li>
<li><code>docker node ls</code>: are nodes Ready and Active? <code>docker node inspect --pretty</code> for labels.</li>
<li>Check networks (<code>docker network ls</code>) and that secrets and configs exist.</li>
<li>Check daemon logs on the node: <code>journalctl -u docker</code>.</li>
</ol>`},
{l:'Advanced', t:'Swarm backup, restore and autolock', h:`
<p>All swarm state (services, networks, secrets, configs, nodes) lives in the Raft data under <code>/var/lib/docker/swarm</code> on every manager.</p>
<pre># backup (on a manager, preferably not the leader)
sudo systemctl stop docker
sudo tar czvf swarm-backup.tgz -C /var/lib/docker swarm
sudo systemctl start docker

# restore on a new machine
sudo systemctl stop docker
sudo rm -rf /var/lib/docker/swarm && sudo tar xzvf swarm-backup.tgz -C /var/lib/docker
sudo systemctl start docker
docker swarm init --force-new-cluster</pre>
<p>Stopping Docker on one manager of three keeps quorum. If autolock is on, you also need the unlock key to restore. <b>Autolock</b> (<code>docker swarm init --autolock</code> or <code>docker swarm update --autolock=true</code>) encrypts the managers' TLS key and Raft encryption key with a key you hold. After a restart a manager stays locked until you run <code>docker swarm unlock</code>. See the key with <code>docker swarm unlock-key</code>; rotate it with <code>--rotate</code>.</p>`},
{l:'Advanced', t:'Talking to legacy systems', h:`
<p>Containerised apps often must reach things that will never be containerised: a mainframe, an Oracle database, an LDAP server, a payment gateway.</p>
<ul>
<li><b>Outbound</b> works by default: containers reach the outside through NAT on the host's IP. Allow that IP in the legacy firewall.</li>
<li>Give the app the address through <b>environment variables, configs or secrets</b>, never baked into the image.</li>
<li>Use <b>external DNS</b> (<code>--dns</code>, or daemon.json <code>"dns"</code>) so names like <code>db.corp.local</code> resolve, or <code>--add-host</code> (services: <code>--host</code>) for one-off entries.</li>
<li>If the legacy system must reach the container on a real LAN address, or does IP-based allow-listing per app, use a <b>macvlan</b> network so the container has its own IP and MAC on the physical network.</li>
<li>Publish ports (host mode for a fixed node, or the routing mesh) so legacy clients can call containerised services.</li>
</ul>`},
{l:'Advanced', t:'Kubernetes: pods and deployments', h:`
<p>Kubernetes objects are YAML you <code>kubectl apply</code>. The ones on this exam:</p>
<ul>
<li><b>Pod</b>: smallest deployable unit. One or more containers sharing one network namespace (same IP, talk over localhost) and volumes.</li>
<li><b>ReplicaSet</b>: keeps N identical pods running. You rarely create one directly.</li>
<li><b>Deployment</b>: manages ReplicaSets for you and adds rolling updates and rollbacks. The swarm "service" equivalent.</li>
<li><b>Labels and selectors</b>: a deployment finds its pods by label, and so does a service.</li>
<li><b>Namespace</b>: a virtual cluster for grouping and access control.</li>
</ul>
<pre>apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
  selector:
    matchLabels: {app: web}
  template:
    metadata:
      labels: {app: web}
    spec:
      containers:
      - name: nginx
        image: nginx:1.27
        ports: [{containerPort: 80}]</pre>
<pre>kubectl apply -f web.yaml
kubectl get deploy,rs,pods
kubectl scale deployment web --replicas=5
kubectl set image deployment/web nginx=nginx:1.28
kubectl rollout status deployment/web
kubectl rollout undo deployment/web
kubectl describe pod web-7d9c-abcde      # Events at the bottom explain failures</pre>`},
{l:'Advanced', t:'Kubernetes: ConfigMaps and Secrets', h:`
<pre>kubectl create configmap app-cfg --from-literal=MODE=prod --from-file=app.properties
kubectl create secret generic db-cred --from-literal=password=s3cret</pre>
<pre>spec:
  containers:
  - name: app
    image: myapp:2.0
    envFrom:
    - configMapRef: {name: app-cfg}        # every key becomes an env var
    env:
    - name: DB_PASSWORD
      valueFrom:
        secretKeyRef: {name: db-cred, key: password}
    volumeMounts:
    - {name: cfg, mountPath: /etc/app}      # each key becomes a file
  volumes:
  - name: cfg
    configMap: {name: app-cfg}</pre>
<ul>
<li>Secret values are only <b>base64-encoded</b>, not encrypted, unless encryption at rest is configured for etcd. Protect them with RBAC.</li>
<li>Files from mounted ConfigMaps update when the ConfigMap changes; environment variables do not until the pod restarts.</li>
</ul>`}
],
scen:[
{t:'Black Friday traffic spike', s:'An online shop runs its web front end as a swarm service with 4 replicas. Marketing expects five times the traffic tomorrow.', d:'Run <code>docker service scale shop_web=20</code> (or change <code>replicas</code> in the stack file and redeploy, so the file stays the source of truth). The routing mesh spreads the new tasks behind the same published port automatically. Afterwards, scale back down.'},
{t:'A data centre rack loses power', s:'A swarm has 3 managers, two in rack A and one in rack B. Rack A loses power.', d:'Two of three managers are gone, so quorum (2) is lost. Containers on rack B keep serving, but nobody can deploy or scale. Run <code>docker swarm init --force-new-cluster</code> on the surviving manager, then promote two workers. Lesson: spread managers across racks or zones, 1-1-1 or 2-2-1.'},
{t:'Patching a server without downtime', s:'Node3 needs a kernel update and a reboot during office hours.', d:'<code>docker node update --availability drain node3</code> moves its tasks to other nodes. Patch and reboot, then set <code>--availability active</code>. Tasks do not move back by themselves; run <code>docker service update --force</code> on busy services if you want them rebalanced.'},
{t:'Monitoring agent on every server', s:'Operations wants a node-exporter container on every machine, including ones added next month.', d:'Create it as a global service: <code>docker service create --mode global --name node-exporter ...</code>. New nodes get a task automatically. Add a constraint such as <code>node.platform.os==linux</code> if Windows nodes exist.'},
{t:'Database must stay on fast disks', s:'Only node2 and node4 have SSDs. The database service must never land elsewhere.', d:'Label them: <code>docker node update --label-add disk=ssd node2</code> (and node4), then <code>--constraint node.labels.disk==ssd</code>. Use node labels, not engine labels, so a worker cannot claim SSDs it does not have.'},
{t:'Bad release goes out', s:'A new image version passes CI but crashes on start in production.', d:'Set <code>--update-failure-action rollback</code> with <code>--update-monitor 30s</code> and a HEALTHCHECK, so the swarm rolls back by itself. Manually: <code>docker service rollback web</code>.'}
],
labs:[
{t:'Build a three-node swarm', g:'Three VMs or Play with Docker nodes. 20 minutes.', s:`
<ol class="steps">
<li>Find node1's IP with <code>ip -4 addr</code>, then on node1: <pre>docker swarm init --advertise-addr 10.0.0.11   # use node1's real IP</pre></li>
<li>Copy the printed join command and run it on node2 and node3.</li>
<li>On node1: <pre>docker node ls</pre> Note the asterisk (your node) and <b>Leader</b> under MANAGER STATUS.</li>
<li>Promote node2 and check the manager status column again: <pre>docker node promote node2
docker node ls</pre></li>
<li>Try <code>docker node ls</code> on node3 (a worker) and read the error.</li>
<li>Demote node2 again so you have one manager and two workers, then rotate the worker token: <pre>docker node demote node2
docker swarm join-token --rotate worker</pre></li>
</ol>`},
{t:'Services: scale, place, update, roll back', g:'Uses the swarm from lab 1. 30 minutes.', s:`
<ol class="steps">
<li><pre>docker service create --name web --replicas 3 -p 8080:80 nginx:1.26
docker service ps web</pre></li>
<li>Open port 8080 on <b>any</b> node, including one without a task: that is the routing mesh.</li>
<li><pre>docker service scale web=6
docker node update --label-add zone=blue node3
docker service update --constraint-add node.labels.zone==blue web
docker service ps web</pre> All running tasks are now on node3.</li>
<li><pre>docker service update --constraint-rm node.labels.zone==blue \\
  --update-parallelism 2 --update-delay 5s --image nginx:1.27 web
watch docker service ps web</pre></li>
<li><pre>docker service rollback web
docker service inspect -f '{{.Spec.TaskTemplate.ContainerSpec.Image}}' web</pre></li>
<li>Create a service with an impossible constraint and diagnose it: <pre>docker service create --name ghost --constraint node.labels.zone==red nginx
docker service ps --no-trunc ghost</pre></li>
</ol>`},
{t:'Deploy and change a stack', g:'Write a compose file and run it as a stack. 30 minutes.', s:`
<ol class="steps">
<li>Create a secret: <pre>printf 'example' | docker secret create db_pass -</pre></li>
<li>Save the stack file from the notes above as <code>stack.yml</code>, but use <code>image: nginx</code> for web, port <code>80:80</code>, and remove the SSD constraint.</li>
<li><pre>docker stack deploy -c stack.yml shop
docker stack services shop
docker network ls | grep shop</pre></li>
<li>Change <code>replicas: 4</code> to <code>6</code> in the file and run the same deploy command again. Check that only the web service changed.</li>
<li><pre>docker exec -it $(docker ps -q -f name=shop_db | head -1) cat /run/secrets/db_pass</pre> (run on the node where the db task is).</li>
<li><code>docker stack rm shop</code>. Check that the secret still exists (it was external).</li>
</ol>`},
{t:'Break quorum on purpose', g:'Learn what lost quorum looks like. Needs 3 managers. 20 minutes.', s:`
<ol class="steps">
<li>Promote node2 and node3 so all three are managers.</li>
<li>On node2 and node3: <pre>sudo systemctl stop docker</pre></li>
<li>On node1: <code>docker service create --name test nginx</code>. Read the error about no leader or quorum. Note that <code>curl localhost:8080</code> to an existing service still works.</li>
<li>Recover: <pre>docker swarm init --force-new-cluster --advertise-addr 10.0.0.11   # node1's IP</pre></li>
<li>Start Docker on node2 and node3; they come back as stale managers. Make them leave (<code>docker swarm leave --force</code>) and rejoin with the manager token.</li>
</ol>`},
{t:'Kubernetes basics on Docker Desktop', g:'Enable Kubernetes in Docker Desktop settings, or use kind or minikube. 30 minutes.', s:`
<ol class="steps">
<li>Apply the Deployment YAML from the notes. <pre>kubectl get pods -l app=web -o wide</pre></li>
<li>Delete a pod and watch it come back: <pre>kubectl delete pod -l app=web --wait=false; kubectl get pods -w</pre></li>
<li><pre>kubectl create configmap app-cfg --from-literal=MODE=prod
kubectl create secret generic db-cred --from-literal=password=s3cret</pre> Add <code>envFrom</code> and <code>secretKeyRef</code> to the YAML and apply again.</li>
<li><pre>kubectl exec deploy/web -- env | grep -E 'MODE|DB_'</pre></li>
<li>Update the image, check rollout history and undo it.</li>
</ol>`}
],
traps:[
'Fault tolerance with N managers is (N−1)/2. Four managers tolerate one failure, the same as three.',
'Losing quorum does not stop running containers. It stops management operations.',
'<code>docker service scale</code> takes <code>name=number</code>. It does not work on global services.',
'Managers run tasks by default. Only draining them keeps workloads off.',
'Drain moves service tasks only. Containers started with <code>docker run</code> on that node keep running.',
'<code>docker stack deploy</code> ignores <code>build</code>. Push the image to a registry first.',
'Swarm does not rebalance existing tasks when a node joins. Use <code>docker service update --force</code>.',
'Templates work in <code>--hostname</code>, <code>--mount</code> and <code>--env</code>, not in every flag.',
'Default update failure action is <b>pause</b>, not rollback. Default order is stop-first.',
'Use <code>--with-registry-auth</code> when a service image comes from a private registry, or workers cannot pull it.',
'Kubernetes Secrets are base64-encoded, which is not encryption.'
],
qs:[
{q:'A swarm has 5 manager nodes. How many managers can fail while the swarm can still be managed?', o:['1','2','3','4'], a:1, e:'Quorum for 5 is 3 (floor(5/2)+1), so 2 can fail. (N−1)/2 = 2.'},
{q:'Why is an odd number of managers recommended?', o:['Raft only accepts odd numbers','An even number adds no extra fault tolerance compared with one fewer manager','Even numbers disable the routing mesh','Workers can only connect to an odd number of managers'], a:1, e:'4 managers need 3 for quorum and tolerate 1 failure, the same as 3 managers, while adding overhead and split-brain risk.'},
{q:'Your 3-manager swarm loses 2 managers permanently. What happens to services already running on workers?', o:['They stop immediately','They keep running, but you cannot create, update or scale services','They are moved to the remaining manager','They are automatically converted to standalone containers and lose their ports'], a:1, e:'Without quorum the control plane cannot change state, but existing tasks keep running.'},
{q:'Which command recovers a swarm that has permanently lost quorum, keeping its services?', o:['docker swarm init --force-new-cluster','docker swarm join --force','docker swarm leave --force','docker swarm update --recover'], a:0, e:'Run on a surviving manager. It keeps the Raft state and creates a single-manager cluster; then add managers again.'},
{q:'Which command displays the command a new manager must run to join the swarm?', o:['docker swarm join-token manager','docker node add --role manager','docker swarm token show manager','docker swarm init --manager'], a:0, e:'<code>docker swarm join-token manager</code> prints the full join command with the manager token.'},
{q:'Which command scales the service "api" to 8 replicas? (Choose two.)', o:['docker service scale api=8','docker service update --replicas 8 api','docker service scale api 8','docker service replicas api=8'], a:[0,1], e:'Both <code>scale api=8</code> and <code>update --replicas 8</code> work. The space-separated form is invalid.'},
{q:'You need exactly one log-shipper task on every node, including nodes added later. What do you use?', o:['--replicas equal to the node count','--mode global','--placement-pref spread=node.id','--replicas-max-per-node 1'], a:1, e:'Global services run one task per eligible node and automatically follow new nodes.'},
{q:'What happens when you run <code>docker service scale agent=3</code> on a global service?', o:['It runs 3 tasks per node','It fails, because global services cannot be scaled','It converts the service to replicated','It limits the service to 3 nodes'], a:1, e:'Scale only applies to replicated services.'},
{q:'A service must run only on nodes labelled <code>env=prod</code>. Which flag?', o:['--constraint node.labels.env==prod','--constraint engine.env=prod','--placement-pref env=prod','--label env=prod'], a:0, e:'Node labels are referenced as <code>node.labels.KEY</code> with <code>==</code> or <code>!=</code>.'},
{q:'How do you add the label <code>ssd=true</code> to node "worker2"?', o:['docker node update --label-add ssd=true worker2','docker node label worker2 ssd=true','docker label add worker2 ssd=true','docker node inspect --label ssd=true worker2'], a:0, e:'<code>docker node update --label-add</code>, run on a manager. Remove with <code>--label-rm</code>.'},
{q:'Why are node labels preferred over engine labels for security-sensitive placement?', o:['Engine labels are not supported in swarm','Node labels are set by managers, while engine labels are set on the node itself and could be faked by a compromised worker','Node labels are encrypted','Engine labels only work with global services'], a:1, e:'Engine labels come from the node\'s own daemon.json; node labels can only be set through the manager API.'},
{q:'A service has 3/3 tasks. After two nodes rejoin the swarm, all tasks are still on node1. Why?', o:['The service has a constraint for node1','Swarm does not rebalance running tasks automatically','The rejoined nodes are drained','The routing mesh pins tasks'], a:1, e:'Only new or replaced tasks go to other nodes. <code>docker service update --force</code> redistributes now.'},
{q:'Which statement about a task is true?', o:['A task can be moved from one node to another while running','A task is assigned to one node and runs one container; if it fails, a new task replaces it','A task can run several containers','Tasks are created only for global services'], a:1, e:'Tasks are the atomic scheduling unit. They are never migrated; they are replaced.'},
{q:'All tasks of a new service stay in Pending. Which are likely causes? (Choose two.)', o:['A placement constraint matches no node','The image tag does not exist','Reservations request more memory than any node has free','The service uses an overlay network'], a:[0,2], e:'Pending means the scheduler cannot place the task. A missing image gives Rejected or Failed with "No such image", after placement.'},
{q:'Which command shows the full error message of a failed task?', o:['docker service ps --no-trunc web','docker service logs --errors web','docker service ls --verbose','docker node ps --errors'], a:0, e:'<code>docker service ps</code> shows the ERROR column; <code>--no-trunc</code> prints it in full.'},
{q:'Your service image is in a private registry. Workers show "No such image". You are logged in on the manager. What fixes it?', o:['Add --with-registry-auth when you create or update the service','Add --insecure to the service','Run docker login on the manager again','Make the service global'], a:0, e:'<code>--with-registry-auth</code> sends the manager client\'s registry credentials to the nodes that run the tasks.'},
{q:'Which flags accept templates such as <code>{{.Node.Hostname}}</code> in docker service create? (Choose two.)', o:['--hostname','--env','--replicas','--publish'], a:[0,1], e:'Templates are supported in --hostname, --mount and --env (and container labels).'},
{q:'What does <code>--update-order start-first</code> do?', o:['Updates the first replica only','Starts the new task before stopping the old one','Starts with the manager nodes','Starts the update after a delay'], a:1, e:'start-first briefly overlaps old and new tasks; the default stop-first stops the old one first.'},
{q:'With no update flags set, what does swarm do if updated tasks fail?', o:['Continue','Pause the update','Roll back','Delete the service'], a:1, e:'The default <code>--update-failure-action</code> is pause.'},
{q:'Which command returns a service to its previous definition?', o:['docker service rollback web','docker service undo web','docker service revert web','docker service update --previous web'], a:0, e:'<code>docker service rollback</code>, or <code>docker service update --rollback</code>.'},
{q:'Which compose file key is ignored by <code>docker stack deploy</code>?', o:['deploy','build','secrets','networks'], a:1, e:'Stacks need images from a registry. <code>build</code> is ignored, as are container_name and links.'},
{q:'You change replicas in stack.yml from 3 to 5. How do you apply it?', o:['docker stack update -c stack.yml shop','Run docker stack deploy -c stack.yml shop again','docker stack scale shop','docker stack rm shop, then deploy'], a:1, e:'Re-running <code>docker stack deploy</code> with the same stack name updates it in place.'},
{q:'A stack "shop" defines a service "web". What is the service called in <code>docker service ls</code>?', o:['web','shop-web','shop_web','shop.web'], a:2, e:'Stack resources get the prefix <code>STACKNAME_</code>.'},
{q:'Which statement about drain availability is true?', o:['It deletes the node from the swarm','Service tasks are rescheduled elsewhere; standalone containers on the node are not affected','It stops all containers on the node','It only affects global services'], a:1, e:'Drain only affects swarm tasks. Pause keeps existing tasks but blocks new ones.'},
{q:'Which command prints the image used by the service "web"?', o:['docker service inspect -f \'{{.Spec.TaskTemplate.ContainerSpec.Image}}\' web','docker service inspect -f \'{{.Image}}\' web','docker inspect -f \'{{.Config.Image}}\' web','docker service ls --image web'], a:0, e:'Service specs nest the image under Spec.TaskTemplate.ContainerSpec.'},
{q:'In Kubernetes, which object adds rolling updates and rollbacks on top of ReplicaSets?', o:['Pod','Deployment','Service','DaemonSet'], a:1, e:'A Deployment manages ReplicaSets and gives you declarative updates and <code>kubectl rollout undo</code>.'},
{q:'Containers in the same Kubernetes pod can reach each other through:', o:['localhost, because they share a network namespace','Only a Service','Only the node IP','An overlay network created per pod'], a:0, e:'All containers in a pod share one IP and network namespace.'},
{q:'How do you expose every key of ConfigMap "app-cfg" as environment variables in a container?', o:['envFrom with configMapRef name app-cfg','env with secretKeyRef','volumeMounts with configMap','kubectl set env --all app-cfg'], a:0, e:'<code>envFrom: - configMapRef: {name: app-cfg}</code>. A volume would make files, not variables.'},
{q:'Which statement about Kubernetes Secrets is true by default?', o:['They are encrypted with AES in etcd','Values are base64-encoded, not encrypted','They can only be used as files','They are stored on each node\'s disk unencrypted only'], a:1, e:'Encryption at rest must be configured separately; base64 is only an encoding.'}
],
ch:[
{t:'Create a replicated nginx service named "front" with 4 replicas on port 8080, which only runs on workers, updates two tasks at a time with a 15-second delay, and rolls back automatically if the update fails.', s:`<pre>docker service create --name front --replicas 4 -p 8080:80 \\
  --constraint node.role==worker \\
  --update-parallelism 2 --update-delay 15s --update-failure-action rollback \\
  nginx:1.27</pre>`},
{t:'Each task of a service named "probe" must set its hostname to the node hostname plus the task slot, for example node2-3.', s:`<pre>docker service create --name probe --replicas 3 \\
  --hostname "{{.Node.Hostname}}-{{.Task.Slot}}" alpine sleep 1d
docker inspect -f '{{.Config.Hostname}}' $(docker ps -q -f name=probe | head -1)</pre>`},
{t:'Take node3 out of service for maintenance, confirm nothing is running there, then bring it back and rebalance the "front" service.', s:`<pre>docker node update --availability drain node3
docker node ps node3                 # all tasks Shutdown
# ...maintenance...
docker node update --availability active node3
docker service update --force front</pre>`},
{t:'Convert this command into a stack file and deploy it as stack "blog": docker run -d -p 80:2368 -e url=http://blog.local -v ghost:/var/lib/ghost/content ghost:5. Run 2 replicas.', s:`<pre>services:
  ghost:
    image: ghost:5
    ports: ["80:2368"]
    environment:
      url: http://blog.local
    volumes: ["ghost:/var/lib/ghost/content"]
    deploy:
      replicas: 2
volumes:
  ghost: {}</pre><pre>docker stack deploy -c blog.yml blog</pre><p>Note: each node gets its own local "ghost" volume. For shared content you would need a shared volume driver (see Domain 6).</p>`},
{t:'Back up the swarm state of a 3-manager cluster without losing quorum.', s:`<pre># on a manager that is not the leader (docker node ls shows Leader)
sudo systemctl stop docker
sudo tar czvf /backup/swarm-$(date +%F).tgz -C /var/lib/docker swarm
sudo systemctl start docker</pre><p>With autolock on, store the unlock key (<code>docker swarm unlock-key</code>) with the backup.</p>`},
{t:'In Kubernetes, run 3 nginx pods with label app=web, give them MODE=prod from a ConfigMap, then roll out nginx:1.28 and roll back.', s:`<pre>kubectl create configmap web-cfg --from-literal=MODE=prod
kubectl create deployment web --image=nginx:1.27 --replicas=3
kubectl set env deployment/web --from=configmap/web-cfg
kubectl set image deployment/web nginx=nginx:1.28
kubectl rollout status deployment/web
kubectl rollout undo deployment/web</pre>`}
]
});
