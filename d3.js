DCA.domains.push({
id:'install', n:3, name:'Installation and configuration', w:15,
why:'Installing the engine, configuring the daemon, logging, TLS, plus installing, sizing and backing up the enterprise pieces (UCP/MKE and DTR/MSR).',
obj:[
'Describe sizing requirements for installation',
'Set up the repository, select a storage driver and install the Docker engine on multiple platforms',
'Configure logging drivers (splunk, journald and others)',
'Set up swarm, configure managers, add nodes and set up the backup schedule',
'Create and manage users and teams',
'Configure the Docker daemon to start on boot',
'Use certificate-based client-server authentication so a Docker daemon has the rights to access images on a registry',
'Describe the use of namespaces, cgroups and certificate configuration',
'Describe and interpret errors to troubleshoot installation issues without assistance',
'Deploy the Docker engine, UCP and DTR on AWS and on premises in an HA configuration',
'Configure backups for UCP and DTR'
],
learn:[
{l:'Basics', t:'Docker editions and where they run', h:`
<ul>
<li><b>Docker Engine (Community, docker-ce)</b>: free, from Docker's own apt/yum repositories, for Ubuntu, Debian, RHEL, Fedora, CentOS Stream, SLES (s390x) and Raspberry Pi OS.</li>
<li><b>Docker Desktop</b>: Windows and macOS (and Linux desktops). Runs the engine inside a small VM.</li>
<li><b>Mirantis Container Runtime</b> (formerly Docker Engine – Enterprise): supported engine for RHEL, Ubuntu, SLES, Rocky and <b>Windows Server</b>, with FIPS 140-2 options.</li>
</ul>
<p>Distribution packages such as <code>docker.io</code> (Ubuntu) or <code>podman-docker</code> are not Docker's; remove them before installing from Docker's repository.</p>`},
{l:'Basics', t:'Installing the engine on Ubuntu', h:`
<pre># 1. remove conflicting packages
for p in docker.io docker-doc docker-compose podman-docker containerd runc; do sudo apt-get remove -y $p; done

# 2. add Docker's GPG key and repository
sudo apt-get update && sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \\
  https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \\
  | sudo tee /etc/apt/sources.list.d/docker.list

# 3. install
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# a specific version
apt-cache madison docker-ce
sudo apt-get install docker-ce=VERSION_STRING docker-ce-cli=VERSION_STRING containerd.io

# 4. verify, start on boot, allow your user
sudo docker run hello-world
sudo systemctl enable --now docker.service containerd.service
sudo usermod -aG docker $USER          # log out and in again; this is root-equivalent access</pre>`},
{l:'Basics', t:'Installing on RHEL, CentOS and Fedora', h:`
<pre>sudo dnf -y install dnf-plugins-core
sudo dnf config-manager --add-repo https://download.docker.com/linux/rhel/docker-ce.repo
sudo dnf install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker</pre>
<p>On older CentOS 7 the commands were <code>yum-config-manager --add-repo</code> and <code>yum install</code>. The convenience script (<code>curl -fsSL https://get.docker.com | sh</code>) is for test machines only. On Windows Server, install Mirantis Container Runtime with its PowerShell script and set the service to automatic: <code>Set-Service docker -StartupType Automatic</code>.</p>`},
{l:'Core', t:'Configuring the daemon: daemon.json', h:`
<p>The daemon reads <code>/etc/docker/daemon.json</code> on Linux and <code>C:\\ProgramData\\docker\\config\\daemon.json</code> on Windows. Restart Docker after changes (a few options, such as debug, labels, live-restore and log level, reload with <code>systemctl reload docker</code>, which sends SIGHUP).</p>
<pre>{
  "storage-driver": "overlay2",
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "3" },
  "dns": ["10.0.0.2", "8.8.8.8"],
  "insecure-registries": ["lab:5000"],
  "registry-mirrors": ["https://mirror.example.com"],
  "data-root": "/data/docker",
  "live-restore": true,
  "debug": false,
  "labels": ["zone=east"],
  "default-address-pools": [{ "base": "10.200.0.0/16", "size": 24 }]
}</pre>
<ul>
<li>An option may be set in daemon.json <b>or</b> as a dockerd flag, never both: the daemon refuses to start ("directives are specified both as a flag and in the configuration file"). Typical case: <code>"hosts"</code> in daemon.json while the systemd unit passes <code>-H fd://</code>. Fix with <code>sudo systemctl edit docker</code> and an empty <code>ExecStart=</code> line followed by <code>ExecStart=/usr/bin/dockerd</code>.</li>
<li><code>live-restore</code> keeps containers running while the daemon is down or upgrading. It does not work with swarm mode.</li>
<li><code>data-root</code> moves <code>/var/lib/docker</code> elsewhere (for example to a bigger disk).</li>
<li>Log-opts values must be strings in JSON: <code>"max-file": "3"</code>, not <code>3</code>.</li>
</ul>`},
{l:'Core', t:'Choosing a storage driver', h:`
<table class="stack"><thead><tr><th>Driver</th><th>Use it when</th></tr></thead><tbody>
<tr><td>overlay2</td><td>Default and recommended on all current Linux distributions; backing filesystem ext4 or xfs (xfs with ftype=1).</td></tr>
<tr><td>devicemapper</td><td>Older RHEL/CentOS kernels. direct-lvm for production, never the default loop-lvm. Deprecated; removed in Engine 25.</td></tr>
<tr><td>btrfs, zfs</td><td>Only when <code>/var/lib/docker</code> is on that filesystem (SLES used btrfs).</td></tr>
<tr><td>aufs</td><td>Very old Ubuntu kernels. Removed.</td></tr>
<tr><td>vfs</td><td>Testing only; no copy-on-write, every layer is a full copy.</td></tr>
<tr><td>windowsfilter</td><td>Windows containers.</td></tr>
</tbody></table>
<p>Check with <code>docker info --format '{{.Driver}}'</code>. Changing the storage driver hides all existing images and containers (they stay on disk under the old driver's folder). Domain 6 goes deeper.</p>`},
{l:'Core', t:'Logging drivers', h:`
<p>A logging driver decides where the container's stdout and stderr go.</p>
<table class="stack"><thead><tr><th>Driver</th><th>Destination</th></tr></thead><tbody>
<tr><td>json-file</td><td>Default. JSON files under /var/lib/docker/containers/ID/. No rotation unless you set max-size.</td></tr>
<tr><td>local</td><td>Efficient compressed local files with rotation by default. Recommended for local logs.</td></tr>
<tr><td>journald</td><td>systemd journal: <code>journalctl CONTAINER_NAME=web</code></td></tr>
<tr><td>syslog</td><td>A syslog server: <code>syslog-address=udp://10.0.0.5:514</code></td></tr>
<tr><td>splunk</td><td>Splunk HTTP Event Collector: needs <code>splunk-url</code> and <code>splunk-token</code></td></tr>
<tr><td>gelf, fluentd</td><td>Graylog and Logstash, or Fluentd/Fluent Bit</td></tr>
<tr><td>awslogs, gcplogs, etwlogs</td><td>CloudWatch, Google Cloud Logging, Windows ETW</td></tr>
<tr><td>none</td><td>Discard everything</td></tr>
</tbody></table>
<pre># default for all new containers (daemon.json), then restart Docker
{ "log-driver": "splunk",
  "log-opts": { "splunk-url": "https://splunk.example.com:8088", "splunk-token": "TOKEN", "tag": "{{.Name}}" } }

# per container
docker run -d --log-driver journald --log-opt tag=web nginx
docker run -d --log-driver syslog --log-opt syslog-address=tcp://10.0.0.5:514 nginx
docker run -d --log-opt mode=non-blocking --log-opt max-buffer-size=4m nginx

docker info --format '{{.LoggingDriver}}'
docker inspect -f '{{.HostConfig.LogConfig.Type}}' web</pre>
<ul>
<li>Changing the daemon default affects only containers created afterwards.</li>
<li><code>docker logs</code> reads json-file, local and journald directly. Since Engine 20.10, "dual logging" keeps a local cache so <code>docker logs</code> also works with remote drivers.</li>
<li><code>mode=non-blocking</code> stops a slow log destination from blocking the app, at the risk of dropping lines.</li>
</ul>`},
{l:'Core', t:'Namespaces and cgroups', h:`
<p><b>Namespaces</b> limit what a process can <b>see</b>:</p>
<table class="stack"><thead><tr><th>Namespace</th><th>Isolates</th></tr></thead><tbody>
<tr><td>pid</td><td>Process IDs; the container's main process is PID 1</td></tr>
<tr><td>net</td><td>Interfaces, IPs, routes, ports</td></tr>
<tr><td>mnt</td><td>Mount points and the filesystem view</td></tr>
<tr><td>ipc</td><td>Shared memory and semaphores</td></tr>
<tr><td>uts</td><td>Hostname and domain name</td></tr>
<tr><td>user</td><td>User and group IDs (root in the container can be an unprivileged user on the host)</td></tr>
<tr><td>cgroup</td><td>The view of the cgroup hierarchy</td></tr>
</tbody></table>
<p><b>Control groups (cgroups)</b> limit what it can <b>use</b>: memory, CPU, block I/O, number of processes, devices. Docker flags such as <code>--memory</code>, <code>--cpus</code>, <code>--pids-limit</code> and <code>--device-read-bps</code> write cgroup settings. The cgroup driver is <code>cgroupfs</code> or <code>systemd</code> (<code>"exec-opts": ["native.cgroupdriver=systemd"]</code>).</p>
<p>You can share a namespace on purpose: <code>--pid=host</code>, <code>--network=host</code>, <code>--ipc=container:db</code>. User namespace remapping is enabled with <code>"userns-remap": "default"</code> in daemon.json (creates the <code>dockremap</code> user, with ranges in /etc/subuid and /etc/subgid).</p>`},
{l:'Core', t:'Protecting the daemon with TLS (mutual certificates)', h:`
<p>By default the daemon listens only on a local Unix socket. To manage it remotely, never open 2375 in plain text: use TLS on <b>2376</b>, where the server and the client each prove their identity with certificates signed by a CA you control.</p>
<pre># CA
openssl genrsa -aes256 -out ca-key.pem 4096
openssl req -new -x509 -days 365 -key ca-key.pem -sha256 -out ca.pem
# server certificate (SANs must include the names and IPs clients use)
openssl genrsa -out server-key.pem 4096
openssl req -subj "/CN=docker1.example.com" -new -key server-key.pem -out server.csr
echo "subjectAltName = DNS:docker1.example.com,IP:10.0.0.11" > extfile.cnf
echo "extendedKeyUsage = serverAuth" >> extfile.cnf
openssl x509 -req -days 365 -sha256 -in server.csr -CA ca.pem -CAkey ca-key.pem -CAcreateserial -out server-cert.pem -extfile extfile.cnf
# client certificate
openssl genrsa -out key.pem 4096
openssl req -subj "/CN=client" -new -key key.pem -out client.csr
echo "extendedKeyUsage = clientAuth" > extfile-client.cnf
openssl x509 -req -days 365 -sha256 -in client.csr -CA ca.pem -CAkey ca-key.pem -CAcreateserial -out cert.pem -extfile extfile-client.cnf</pre>
<pre># daemon
dockerd --tlsverify --tlscacert=ca.pem --tlscert=server-cert.pem --tlskey=server-key.pem -H=0.0.0.0:2376
# client, explicit
docker --tlsverify --tlscacert=ca.pem --tlscert=cert.pem --tlskey=key.pem -H=docker1.example.com:2376 version
# client, by environment (files named ca.pem, cert.pem, key.pem in ~/.docker or DOCKER_CERT_PATH)
export DOCKER_HOST=tcp://docker1.example.com:2376 DOCKER_TLS_VERIFY=1</pre>
<p><b>Daemon to registry</b> with client certificates: put files in <code>/etc/docker/certs.d/registry.example.com:5000/</code>: <code>ca.crt</code> (the registry's CA), <code>client.cert</code> and <code>client.key</code>. The engine presents the client certificate when it pulls or pushes, so the registry can verify that this daemon is allowed. Alternatives for remote control: SSH (<code>DOCKER_HOST=ssh://user@host</code>) and contexts (<code>docker context create prod --docker "host=ssh://ops@prod1"</code>, <code>docker context use prod</code>).</p>`},
{l:'Core', t:'Setting up swarm with a backup schedule', h:`
<ul>
<li>Initialise on the first manager, join two (or four) more managers and the workers. Put managers in different zones.</li>
<li>Back up <code>/var/lib/docker/swarm</code> from a non-leader manager on a schedule, for example nightly with cron, stopping Docker only on that manager. Keep the autolock key with the backups.</li>
<li>For the full enterprise platform, back up in this order: <b>swarm, then UCP, then DTR</b>. Restore in the same order.</li>
</ul>
<pre># /etc/cron.d/swarm-backup  (on manager3, which is not the leader)
0 2 * * * root systemctl stop docker &amp;&amp; tar czf /backup/swarm-$(date +\\%F).tgz -C /var/lib/docker swarm; systemctl start docker</pre>`},
{l:'Advanced', t:'Sizing and preparing UCP/MKE and DTR/MSR nodes', h:`
<table class="stack"><thead><tr><th>Node</th><th>Minimum</th><th>Recommended for production</th></tr></thead><tbody>
<tr><td>UCP/MKE manager</td><td>8 GB RAM, 2 vCPUs</td><td>16 GB RAM, 4 vCPUs, 25 to 100 GB free disk</td></tr>
<tr><td>Worker</td><td>4 GB RAM</td><td>Sized for the workloads it runs</td></tr>
<tr><td>DTR/MSR replica</td><td>As a worker, with more disk for caching</td><td>16 GB RAM, 4 vCPUs; image data on shared storage</td></tr>
</tbody></table>
<p class="note">Figures as published in the UCP 3.x era documentation; check the current MKE and MSR docs for exact numbers.</p>
<ul>
<li>Static IPs and unique hostnames for every node; clocks synchronised with NTP (certificates fail with clock skew).</li>
<li>Same engine version on all nodes; supported OS and kernel.</li>
<li>Open ports: 443 (UCP UI/API), 6443 (Kubernetes API), 2376 and 12376 (engine and UCP proxy), 2377, 7946, 4789, 179 (Calico BGP), 10250 (kubelet) and 12379 to 12387 (internal UCP components).</li>
<li>Do not run DTR on UCP manager nodes; DTR replicas go on workers.</li>
</ul>`},
{l:'Advanced', t:'Installing UCP and DTR in high availability', h:`
<pre># UCP/MKE on the first manager
docker container run --rm -it --name ucp \\
  -v /var/run/docker.sock:/var/run/docker.sock \\
  docker/ucp:3.2.5 install --host-address 10.0.0.11 --san ucp.example.com --interactive
# then join 2 or 4 more managers with the manager join token (UI: Shared resources, Nodes, Add node)

# DTR/MSR on a worker, then 2 more replicas
docker run -it --rm docker/dtr:2.7.5 install \\
  --ucp-node worker1 --ucp-url https://ucp.example.com --ucp-username admin --ucp-insecure-tls
docker run -it --rm docker/dtr:2.7.5 join \\
  --ucp-node worker2 --existing-replica-id REPLICA_ID --ucp-url https://ucp.example.com --ucp-insecure-tls</pre>
<ul>
<li><b>UCP HA</b>: 3, 5 or 7 managers behind a <b>layer 4 (TCP pass-through)</b> load balancer on 443 and 6443. The load balancer must not terminate TLS, because UCP uses mutual TLS. Health check: <code>https://NODE/_ping</code>.</li>
<li><b>DTR HA</b>: 3 or 5 replicas (its database, RethinkDB, needs a majority too), all using the same shared image storage (S3, Azure Blob, Swift, or NFS), behind a load balancer; health check <code>/_ping</code>.</li>
<li><b>On AWS</b>: managers in three availability zones, private subnets, an NLB/ELB for UCP and one for DTR, S3 for DTR storage, security groups opening the swarm and UCP ports, IAM roles. Mirantis's current installer is <b>Launchpad</b> (<code>launchpad apply</code> with a launchpad.yaml); the Docker era offered "Docker EE for AWS" templates.</li>
<li><b>On premises</b>: the same layout across racks, an F5, HAProxy or NGINX load balancer, and NFS or on-site object storage for DTR.</li>
</ul>`},
{l:'Advanced', t:'Backing up UCP and DTR', h:`
<pre># UCP: run on a manager. Manager containers pause briefly; workloads are not affected.
docker container run --rm -i --log-driver none --name ucp \\
  -v /var/run/docker.sock:/var/run/docker.sock \\
  docker/ucp:3.2.5 backup --passphrase "a-long-passphrase" &gt; /backup/ucp-backup.tar

# DTR: metadata only. Back up the image storage separately (S3 versioning, NFS snapshots).
docker run -i --rm --log-driver none docker/dtr:2.7.5 backup \\
  --ucp-url https://ucp.example.com --ucp-username admin --ucp-insecure-tls \\
  --existing-replica-id REPLICA_ID &gt; /backup/dtr-metadata.tar</pre>
<ul>
<li>UCP backup contains UCP configuration, certificates and keys, users, teams, organisations, grants and collections. It does <b>not</b> contain your swarm services (that is the swarm backup).</li>
<li>DTR backup contains configuration, repository metadata, access control, Notary signing data and scan results, but <b>not image layers</b> and not users or teams (those come from UCP).</li>
<li>Restore UCP only onto a swarm without UCP, with the same UCP version. Use a passphrase; a backup without one is not encrypted.</li>
<li>Test restores; schedule backups with cron or your scheduler, and store them off-cluster.</li>
</ul>`},
{l:'Advanced', t:'Users, organisations and teams in UCP/MKE', h:`
<ul>
<li><b>Users</b> are created by an admin in the UI (Access Control, Users, Create) or synchronised from LDAP/Active Directory. An admin can make a user an admin.</li>
<li><b>Organisations</b> group <b>teams</b>; teams group users. Permissions are granted to users, teams or whole organisations.</li>
<li>With LDAP, team membership can be synced from an LDAP group or search filter; users are created on sync or just in time at first login.</li>
<li>DTR uses the same users, organisations and teams (single sign-on with UCP). Repository permissions in DTR are given to teams.</li>
</ul>
<p>Domain 5 covers grants, roles and collections.</p>`},
{l:'Advanced', t:'Troubleshooting installation', h:`
<table class="stack"><thead><tr><th>Error</th><th>Likely cause and fix</th></tr></thead><tbody>
<tr><td>Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running?</td><td>Daemon stopped or failed (<code>systemctl status docker</code>, <code>journalctl -u docker</code>), or DOCKER_HOST points elsewhere.</td></tr>
<tr><td>permission denied while trying to connect to the Docker daemon socket</td><td>User not in the docker group, or has not logged in again after being added. Use sudo or <code>newgrp docker</code>.</td></tr>
<tr><td>directives are specified both as a flag and in the configuration file</td><td>Same option in daemon.json and in the systemd unit. Remove one.</td></tr>
<tr><td>invalid character looking for beginning of object key string</td><td>daemon.json is not valid JSON (trailing comma, quotes). Check it with <code>python3 -m json.tool /etc/docker/daemon.json</code> or <code>dockerd --validate</code>.</td></tr>
<tr><td>error initializing graphdriver / driver not supported</td><td>Storage driver not supported by the kernel or backing filesystem.</td></tr>
<tr><td>x509: certificate signed by unknown authority</td><td>Registry or daemon uses a private CA: add it under /etc/docker/certs.d/HOST:PORT/ca.crt.</td></tr>
<tr><td>x509: certificate has expired or is not yet valid</td><td>Clock skew between nodes. Enable NTP.</td></tr>
<tr><td>WARNING: No swap limit support</td><td>Kernel boots without swap accounting; add <code>cgroup_enable=memory swapaccount=1</code> to GRUB if you need swap limits.</td></tr>
<tr><td>no space left on device</td><td>/var/lib/docker is full: prune, or move data-root to a bigger disk.</td></tr>
</tbody></table>
<p>Run the daemon in the foreground with debug output to see startup errors: <code>sudo dockerd --debug</code>, or set <code>"debug": true</code>.</p>`}
],
scen:[
{t:'New production hosts for a bank', s:'Ten Ubuntu servers must run the engine, pinned to an approved version, starting at boot, with logs going to Splunk.', d:'Add Docker\'s apt repository, install the approved version with <code>docker-ce=VERSION</code>, hold it with <code>apt-mark hold</code>, <code>systemctl enable docker</code>, and set <code>"log-driver": "splunk"</code> with url and token in daemon.json. Automate with Ansible so every host is identical.'},
{t:'Logs filling the disk', s:'A chatty container wrote a 40 GB json log file.', d:'json-file does not rotate by default. Set <code>"log-opts": {"max-size": "10m", "max-file": "3"}</code> or switch to the <code>local</code> driver. Recreate existing containers so they pick up the new defaults.'},
{t:'Remote management from a laptop', s:'An engineer wants to run docker commands against a lab server from their laptop.', d:'Either SSH (<code>docker context create lab --docker "host=ssh://me@lab1"</code>) or TLS on 2376 with a client certificate. Never <code>-H tcp://0.0.0.0:2375</code>: anyone on the network would be root on that server.'},
{t:'Disaster recovery drill', s:'The UCP cluster in one data centre is lost.', d:'Rebuild nodes, restore the swarm backup, then <code>docker/ucp restore</code> from the UCP backup (same version), then DTR restore with its metadata backup, pointing at the surviving S3 bucket for images.'}
],
labs:[
{t:'Install Docker by hand on Linux', g:'A fresh Ubuntu VM. 30 minutes.', s:`
<ol class="steps">
<li>Follow the Ubuntu steps in the notes. Install a version one release older than the newest, using <code>apt-cache madison docker-ce</code>.</li>
<li><pre>docker version
docker info --format 'Driver: {{.Driver}}  Logging: {{.LoggingDriver}}  Cgroup: {{.CgroupDriver}}'
systemctl is-enabled docker</pre></li>
<li>Upgrade to the newest version with apt and check that existing containers survive (try with and without <code>"live-restore": true</code>).</li>
</ol>`},
{t:'Break and fix daemon.json', g:'Learn to read daemon errors. 20 minutes.', s:`
<ol class="steps">
<li>Add a trailing comma to daemon.json and restart Docker. Read the error in <code>journalctl -u docker -n 30</code>.</li>
<li>Fix it, then add <code>"hosts": ["unix:///var/run/docker.sock"]</code> and restart. Read the "specified both as a flag" error.</li>
<li>Fix it with a systemd override: <pre>sudo systemctl edit docker
# add:
[Service]
ExecStart=
ExecStart=/usr/bin/dockerd
sudo systemctl daemon-reload &amp;&amp; sudo systemctl restart docker</pre></li>
</ol>`},
{t:'Logging drivers', g:'15 minutes.', s:`
<ol class="steps">
<li><pre>docker run -d --name j --log-driver journald alpine sh -c 'while true; do echo hi; sleep 2; done'
journalctl CONTAINER_NAME=j -n 5
docker logs j</pre></li>
<li>Set the daemon default to <code>local</code> in daemon.json, restart, and compare <code>docker inspect -f '{{.HostConfig.LogConfig.Type}}'</code> on an old and a new container.</li>
<li>Run a container with <code>--log-driver none</code> and try <code>docker logs</code>.</li>
</ol>`},
{t:'Remote daemon over TLS', g:'Two VMs or one VM and your laptop. 40 minutes.', s:`
<ol class="steps">
<li>Generate the CA, server and client certificates as in the notes, with the server VM's IP in the SAN.</li>
<li>Configure the daemon with <code>tlsverify</code>, <code>tlscacert</code>, <code>tlscert</code>, <code>tlskey</code> and <code>hosts</code> in daemon.json (with the systemd override).</li>
<li>From the client: <pre>docker --tlsverify --tlscacert=ca.pem --tlscert=cert.pem --tlskey=key.pem -H=SERVER_IP:2376 info</pre></li>
<li>Try without the client certificate and read the TLS error.</li>
</ol>`}
],
traps:[
'json-file is the default logging driver; local is the recommended efficient one. Neither is journald.',
'Changing the default logging driver only affects containers created after the restart.',
'A setting in both daemon.json and a dockerd flag stops the daemon from starting.',
'live-restore is not compatible with swarm mode.',
'2375 is the unencrypted API port, 2376 the TLS one. Never expose 2375.',
'In certs.d, the engine treats .crt as a CA and .cert as a client certificate.',
'UCP backup does not include swarm services; DTR backup does not include image layers.',
'Backup and restore order: swarm, UCP, DTR.',
'UCP needs a layer 4 (TCP pass-through) load balancer, not one that terminates TLS.',
'Adding a user to the docker group gives them root-level control of the host.',
'Do not install DTR replicas on UCP manager nodes.'
],
qs:[
{q:'Which file configures the Docker daemon on Linux?', o:['/etc/docker/daemon.json','/etc/docker/docker.conf','~/.docker/config.json','/var/lib/docker/config.yml'], a:0, e:'~/.docker/config.json is the client configuration (credentials, contexts).'},
{q:'Which command makes the Docker daemon start at boot on a systemd host?', o:['sudo systemctl enable docker','sudo docker enable --boot','sudo systemctl start docker','sudo chkconfig dockerd auto'], a:0, e:'enable creates the boot link; start only starts it now. <code>enable --now</code> does both.'},
{q:'What is the default logging driver for a new Docker installation?', o:['journald','json-file','syslog','local'], a:1, e:'json-file, with no rotation unless max-size is set.'},
{q:'Which daemon.json snippet limits json-file logs to three files of 10 MB?', o:['"log-opts": {"max-size": "10m", "max-file": "3"}','"log-opts": {"max-size": 10, "max-file": 3}','"log-rotate": "10m*3"','"log-driver": "json-file:10m:3"'], a:0, e:'Log option values must be strings.'},
{q:'You change the default logging driver to syslog and restart Docker. Which containers use syslog?', o:['All containers','Only containers created after the change','Only running containers','Only containers restarted after the change'], a:1, e:'Existing containers keep the logging configuration they were created with.'},
{q:'Which logging drivers can <code>docker logs</code> read natively, without dual logging? (Choose three.)', o:['json-file','local','journald','splunk','syslog'], a:[0,1,2], e:'Remote drivers need the dual-logging cache (Engine 20.10+) for docker logs to work.'},
{q:'The daemon will not start: "the following directives are specified both as a flag and in the configuration file: hosts". What is wrong?', o:['hosts is set in daemon.json and -H is passed by the systemd unit','The hosts file /etc/hosts is corrupt','Two daemons are running','DNS is misconfigured'], a:0, e:'Remove one source, usually by overriding ExecStart in a systemd drop-in.'},
{q:'Which is the recommended storage driver on current Ubuntu, Debian and RHEL?', o:['devicemapper','aufs','overlay2','vfs'], a:2, e:'overlay2 on ext4 or xfs (ftype=1).'},
{q:'Which Linux feature limits how much memory and CPU a container can use?', o:['Namespaces','Control groups (cgroups)','seccomp','AppArmor'], a:1, e:'Namespaces control what a process can see; cgroups control what it can use.'},
{q:'Which namespace gives a container its own hostname?', o:['uts','pid','ipc','mnt'], a:0, e:'UTS (Unix Time-Sharing) isolates the hostname and domain name.'},
{q:'Which port does a TLS-protected Docker daemon conventionally listen on?', o:['2375','2376','2377','4789'], a:1, e:'2375 is unencrypted; 2377 is swarm management; 4789 is VXLAN.'},
{q:'Which environment variables point the client at a remote TLS daemon? (Choose two.)', o:['DOCKER_HOST=tcp://host:2376','DOCKER_TLS_VERIFY=1','DOCKER_REMOTE=1','DOCKER_SECURE=true'], a:[0,1], e:'DOCKER_CERT_PATH optionally says where ca.pem, cert.pem and key.pem are.'},
{q:'A registry requires client certificates. Which files go in /etc/docker/certs.d/reg.corp:5000/? (Choose three.)', o:['ca.crt','client.cert','client.key','client.crt'], a:[0,1,2], e:'A .crt file is treated as a CA. The client certificate must end in .cert.'},
{q:'"Got permission denied while trying to connect to the Docker daemon socket". What is the most likely fix?', o:['Add the user to the docker group and log in again','Reinstall Docker','Open port 2375','Change the storage driver'], a:0, e:'Or use sudo. Remember docker group membership is root-equivalent.'},
{q:'What is the minimum memory for a UCP manager node, as documented for UCP 3.x?', o:['2 GB','4 GB','8 GB','32 GB'], a:2, e:'8 GB minimum, 16 GB recommended for production managers. Workers need at least 4 GB.'},
{q:'What kind of load balancer should sit in front of UCP managers?', o:['Layer 7 that terminates TLS','Layer 4 TCP pass-through','DNS round robin only','No load balancer is supported'], a:1, e:'UCP relies on mutual TLS, so the load balancer must not terminate TLS.'},
{q:'What does a DTR backup NOT include?', o:['Repository metadata','Image layers (blob storage)','Notary signing data','Scan results'], a:1, e:'Back up the image storage separately, for example with object storage versioning.'},
{q:'In which order should you back up a Docker Enterprise platform?', o:['DTR, UCP, swarm','UCP, DTR, swarm','Swarm, UCP, DTR','Any order'], a:2, e:'Swarm first, then UCP, then DTR. Restore in the same order.'},
{q:'Where should DTR replicas run?', o:['On UCP manager nodes','On UCP worker nodes','Outside the cluster only','On any node, including managers'], a:1, e:'Keep managers for the control plane; DTR replicas go on workers.'},
{q:'Swarm nodes report "x509: certificate has expired or is not yet valid" just after joining. What is the most likely cause?', o:['Clocks are not synchronised','Wrong storage driver','The overlay network is not encrypted','The node has too little RAM'], a:0, e:'Certificates are time-sensitive. Use NTP on every node.'}
],
ch:[
{t:'Configure the daemon so that all new containers log to journald with the container name as tag, and keep containers running during daemon restarts.', s:`<pre>{
  "log-driver": "journald",
  "log-opts": { "tag": "{{.Name}}" },
  "live-restore": true
}</pre><pre>sudo systemctl restart docker
docker info --format '{{.LoggingDriver}}'</pre><p>Remember live-restore cannot be used on swarm nodes.</p>`},
{t:'Run one nginx container that logs to a syslog server at 10.0.0.5 over TCP, without changing the daemon default.', s:`<pre>docker run -d --name web --log-driver syslog \\
  --log-opt syslog-address=tcp://10.0.0.5:514 --log-opt tag=web nginx
docker inspect -f '{{.HostConfig.LogConfig}}' web</pre>`},
{t:'Move Docker\'s data from /var/lib/docker to /data/docker.', s:`<pre>sudo systemctl stop docker
sudo rsync -aP /var/lib/docker/ /data/docker/
echo '{ "data-root": "/data/docker" }' | sudo tee /etc/docker/daemon.json   # merge with existing settings
sudo systemctl start docker
docker info --format '{{.DockerRootDir}}'</pre>`},
{t:'Make the daemon listen on the Unix socket and on TCP 2376 with mutual TLS, using daemon.json on a systemd host.', s:`<pre>{
  "hosts": ["unix:///var/run/docker.sock", "tcp://0.0.0.0:2376"],
  "tlsverify": true,
  "tlscacert": "/etc/docker/tls/ca.pem",
  "tlscert": "/etc/docker/tls/server-cert.pem",
  "tlskey": "/etc/docker/tls/server-key.pem"
}</pre><pre>sudo systemctl edit docker      # [Service] ExecStart=  then  ExecStart=/usr/bin/dockerd
sudo systemctl daemon-reload &amp;&amp; sudo systemctl restart docker</pre>`},
{t:'Write a nightly cron job that backs up UCP with a passphrase to /backup, keeping the date in the file name.', s:`<pre># /etc/cron.d/ucp-backup on a UCP manager
30 1 * * * root docker container run --rm -i --log-driver none --name ucp -v /var/run/docker.sock:/var/run/docker.sock docker/ucp:3.2.5 backup --passphrase "a-long-passphrase" &gt; /backup/ucp-$(date +\\%F).tar</pre><p>In cron, % must be escaped as \\%.</p>`}
]
});
