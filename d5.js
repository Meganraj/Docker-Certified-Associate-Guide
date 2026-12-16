DCA.domains.push({
id:'security', n:5, name:'Security', w:15,
why:'What Docker and swarm secure by default, and what you add: signing, scanning, secrets, RBAC, LDAP, client bundles and certificates.',
obj:[
'Describe the process of signing an image',
'Demonstrate that an image passes a security scan',
'Enable Docker Content Trust',
'Configure RBAC in UCP',
'Integrate UCP with LDAP/AD',
'Demonstrate the creation of UCP client bundles',
'Describe default engine security',
'Describe swarm default security',
'Describe MTLS',
'Identity roles',
'Describe the difference between UCP workers and managers',
'Describe the process to use external certificates with UCP and DTR'
],
learn:[
{l:'Basics', t:'Default engine security: the layers that protect the host', h:`
<ul>
<li><b>Namespaces</b> hide other processes, networks, mounts and hostnames.</li>
<li><b>Cgroups</b> stop one container from starving the host of memory, CPU or PIDs (once you set limits).</li>
<li><b>Capabilities</b>: root's powers are split into about 40 capabilities. Docker gives containers a small default set (for example CHOWN, NET_BIND_SERVICE, SETUID, KILL) and drops the dangerous ones (SYS_ADMIN, NET_ADMIN, SYS_MODULE, SYS_TIME...).</li>
<li><b>seccomp</b>: the default profile blocks about 44 risky system calls (such as <code>mount</code>, <code>reboot</code>, <code>kexec_load</code>).</li>
<li><b>AppArmor</b> (Ubuntu/Debian, profile <code>docker-default</code>) or <b>SELinux</b> (RHEL) add mandatory access control.</li>
<li>Read-only paths in /proc and /sys, no devices by default.</li>
</ul>
<p>Weak points to know: by default the process in the container runs as <b>root</b>, and without user namespaces that is UID 0 on the host too. Anyone who can talk to the <b>daemon socket</b> (the docker group) is effectively root on the host.</p>`},
{l:'Basics', t:'Hardening a container', h:`
<pre>docker run -d --name api \\
  --user 1000:1000 \\
  --read-only --tmpfs /tmp \\
  --cap-drop ALL --cap-add NET_BIND_SERVICE \\
  --security-opt no-new-privileges \\
  --memory 256m --pids-limit 100 \\
  myapi:1.0</pre>
<ul>
<li>Never use <code>--privileged</code> unless you must: it gives all capabilities and all devices and disables seccomp and AppArmor confinement.</li>
<li>Do not mount <code>/var/run/docker.sock</code> into containers; that is full host control.</li>
<li><b>User namespace remapping</b> (<code>"userns-remap": "default"</code>) maps container root to an unprivileged host UID. <b>Rootless mode</b> runs the whole daemon as a normal user.</li>
<li>Docker Bench for Security checks a host against the CIS Docker Benchmark.</li>
</ul>`},
{l:'Core', t:'Mutual TLS (mTLS)', h:`
<p>In normal TLS (a website), only the <b>server</b> proves who it is with a certificate. In <b>mutual TLS</b> both sides present certificates signed by a CA the other trusts, and both verify. Nobody without a valid certificate can even connect.</p>
<p>Docker uses mTLS for the daemon's TCP socket (Domain 3), for all swarm node-to-node control traffic, for UCP client bundles, and between UCP components.</p>`},
{l:'Core', t:'Swarm default security', h:`
<ul>
<li>When you <code>docker swarm init</code>, the first manager creates a <b>root CA</b> and issues itself a certificate. Every node that joins gets its own certificate. All management traffic between nodes uses <b>mutual TLS</b>.</li>
<li>The node certificate encodes identity: CN = node ID, OU = role (<code>swarm-manager</code> or <code>swarm-worker</code>), O = swarm ID. That is why a role change issues a new certificate.</li>
<li>Certificates <b>rotate automatically</b>, every 90 days by default: <code>docker swarm update --cert-expiry 720h</code>.</li>
<li><b>Join tokens</b> look like <code>SWMTKN-1-HASH-SECRET</code>. The HASH is a digest of the root CA certificate, so a joining node can check it is talking to the real swarm. The SECRET decides worker or manager. Rotate with <code>docker swarm join-token --rotate worker</code>.</li>
<li>The <b>Raft log</b> on managers is <b>encrypted at rest</b>. With <b>autolock</b>, the keys themselves are protected by an unlock key you hold.</li>
<li>Rotate the whole CA: <code>docker swarm ca --rotate</code>. Use your own CA: <code>docker swarm init --external-ca protocol=cfssl,url=https://ca.example.com</code>, or <code>docker swarm ca --rotate --ca-cert ca.pem --ca-key ca-key.pem</code>.</li>
<li>Overlay <b>data</b> is not encrypted unless the network is created with <code>--opt encrypted</code>.</li>
</ul>`},
{l:'Core', t:'Docker secrets', h:`
<pre>printf 'Sup3rS3cret' | docker secret create db_pass -
docker secret create tls_key ./server.key
docker service create --name db --secret db_pass \\
  -e POSTGRES_PASSWORD_FILE=/run/secrets/db_pass postgres:16
docker service create --name web --secret source=tls_key,target=server.key,mode=0400 nginx
docker secret ls
docker secret inspect db_pass        # metadata only, never the value</pre>
<ul>
<li>Stored <b>encrypted</b> in the Raft log; sent over mTLS only to nodes running a task that uses the secret.</li>
<li>Inside the container they are files in an in-memory <b>tmpfs</b> at <b>/run/secrets/NAME</b> (Windows: <code>C:\\ProgramData\\Docker\\secrets</code>, not in memory). Never environment variables, so they do not leak through <code>docker inspect</code>.</li>
<li>Swarm services only. Plain <code>docker run</code> cannot use swarm secrets (Compose emulates them with bind mounts).</li>
<li>Maximum size 500 KB. Secrets are immutable and cannot be removed while a service uses them. Rotate: create <code>db_pass_v2</code>, then <code>docker service update --secret-rm db_pass --secret-add source=db_pass_v2,target=db_pass db</code>.</li>
</ul>`},
{l:'Core', t:'Signing images with Docker Content Trust', h:`
<p>Content trust lets consumers verify the <b>publisher</b> and <b>integrity</b> of an image tag. It is built on Notary (The Update Framework).</p>
<table class="stack"><thead><tr><th>Key</th><th>Purpose</th><th>Where</th></tr></thead><tbody>
<tr><td>Root (offline)</td><td>Root of trust for one or more repositories; signs the others</td><td>Kept offline and backed up</td></tr>
<tr><td>Targets (repository)</td><td>Signs the list of tags and their digests</td><td>Client, protected by a passphrase</td></tr>
<tr><td>Delegation</td><td>Lets other people or CI sign specific repositories</td><td>Each signer</td></tr>
<tr><td>Snapshot, timestamp</td><td>Freshness and consistency, to stop replay and freeze attacks</td><td>Usually managed by the Notary server</td></tr>
</tbody></table>
<pre>export DOCKER_CONTENT_TRUST=1              # enable for this shell
docker push dtr.example.com/team/app:1.0   # signs on push
docker pull dtr.example.com/team/app:1.0   # verifies; unsigned tags are refused
docker trust inspect --pretty dtr.example.com/team/app:1.0
docker trust key load key.pem --name alice # UCP client bundle key as delegation key
docker trust signer add --key cert.pem alice dtr.example.com/team/app
docker trust sign dtr.example.com/team/app:1.0
docker pull --disable-content-trust some/unsigned:tag   # one-off override</pre>
<p>Keys live in <code>~/.docker/trust/private</code>. In UCP, admins can enable <b>"Run only signed images"</b> and require signatures from members of specific teams; UCP then refuses to deploy anything else. Content trust is a client-side setting; UCP's policy enforces it on the cluster.</p>`},
{l:'Core', t:'Image scanning: proving an image passes', h:`
<ul>
<li>DTR/MSR compares each layer's packages and libraries against a CVE database (updated online, or offline by uploading a file).</li>
<li>Enable in System, Security: turn on scanning and choose online or offline database updates. Per repository: <b>scan on push</b> or manual scan.</li>
<li>Results show critical, major and minor vulnerabilities per layer and component, with CVE details. An image "passes" when it meets your policy, for example zero critical.</li>
<li>Combine with <b>promotion policies</b> (only promote when critical = 0) and the UCP signed-images rule for a full supply-chain gate.</li>
<li>Outside DTR: <code>docker scout cves myimg:1.0</code>, <code>docker scout quickview</code>, or tools such as Trivy in CI.</li>
</ul>`},
{l:'Advanced', t:'RBAC in UCP/MKE', h:`
<p>Access is given by a <b>grant</b>: <b>Subject</b> + <b>Role</b> + <b>Resource set</b>.</p>
<ul>
<li><b>Subjects</b>: users, teams, organisations (and Kubernetes service accounts).</li>
<li><b>Roles</b>: sets of allowed operations. Built-in: <b>None</b>, <b>View Only</b>, <b>Restricted Control</b> (can create and edit resources but not use risky options such as bind-mounting host paths, privileged mode or exec into containers), <b>Scheduler</b> (can view nodes and schedule workloads on them), <b>Full Control</b>. Admins can create custom roles.</li>
<li><b>Resource sets</b>: <b>collections</b> for swarm (a folder-like hierarchy such as <code>/Shared/prod/payments</code>) and <b>namespaces</b> for Kubernetes.</li>
</ul>
<p>Built-in collections: <code>/System</code> (UCP managers, DTR nodes), <code>/Shared</code> (worker nodes everybody can schedule on), and <code>/Shared/Private/USERNAME</code> (each user's private collection). Put a resource in a collection with the label <code>com.docker.ucp.access.label=/prod</code>. Assigning <b>nodes</b> to a collection gives <b>node isolation</b>: team A's workloads run only on team A's nodes. Collections are hierarchical: a grant on <code>/prod</code> covers <code>/prod/web</code>.</p>
<p>Kubernetes has its own RBAC objects (Role, ClusterRole, RoleBinding, ClusterRoleBinding); UCP grants on namespaces create these for you.</p>`},
{l:'Advanced', t:'Integrating UCP with LDAP or Active Directory', h:`
<p>Admin Settings, Authentication and Authorization, LDAP enabled:</p>
<ul>
<li><b>LDAP server URL</b> (<code>ldaps://dc1.corp.local:636</code> preferred, or StartTLS), and whether to skip TLS verification (labs only).</li>
<li><b>Reader DN and password</b>: an account allowed to search the directory.</li>
<li><b>User search configuration</b>: base DN, username attribute (<code>sAMAccountName</code> for AD, <code>uid</code> for OpenLDAP), full name attribute, filter, and whether to search subtrees.</li>
<li><b>Sync interval</b> (hours) and <b>just-in-time provisioning</b> (create users when they first log in).</li>
<li>Test a login with the <b>LDAP test login</b> before saving.</li>
<li>Team membership can be synced from an LDAP group DN (member attribute) or a search filter, set on each team.</li>
</ul>
<p>Keep a local admin account that can still log in in case the directory is unreachable.</p>`},
{l:'Advanced', t:'UCP client bundles', h:`
<p>A <b>client bundle</b> is a zip with your personal certificate and key, the UCP CA, and scripts that point docker and kubectl at UCP. Every command then runs <b>as you</b>, limited by your grants.</p>
<pre># UI: your user menu, My profile, Client bundles, New client bundle
# or the API:
AUTHTOKEN=$(curl -sk -d '{"username":"alice","password":"..."}' https://ucp.example.com/auth/login | jq -r .auth_token)
curl -sk -H "Authorization: Bearer $AUTHTOKEN" https://ucp.example.com/api/clientbundle -o bundle.zip
unzip bundle.zip -d bundle &amp;&amp; cd bundle
eval "$(&lt;env.sh)"        # Windows: .\\env.ps1   (or env.cmd)
docker version          # Server shows ucp/x.y.z
kubectl get nodes</pre>
<p>The bundle contains <code>ca.pem</code>, <code>cert.pem</code>, <code>key.pem</code>, <code>cert.pub</code>, <code>kube.yml</code>, and <code>env.sh</code>, <code>env.ps1</code>, <code>env.cmd</code>. env.sh sets <code>DOCKER_HOST=tcp://ucp.example.com:443</code>, <code>DOCKER_TLS_VERIFY=1</code>, <code>DOCKER_CERT_PATH</code> and <code>KUBECONFIG</code>. Revoke a bundle by deleting its public key from the user's profile.</p>`},
{l:'Advanced', t:'UCP managers versus workers', h:`
<table class="stack"><thead><tr><th>UCP manager</th><th>UCP worker</th></tr></thead><tbody>
<tr><td>Swarm manager plus UCP control plane: ucp-controller (UI and API), ucp-auth-api and ucp-auth-store (identity), ucp-kv (etcd), ucp-cluster-root-ca and ucp-client-root-ca, ucp-swarm-manager, Kubernetes API server, scheduler and controller manager</td><td>Runs workloads. UCP components: ucp-agent, ucp-proxy, kubelet, kube-proxy and Calico</td></tr>
<tr><td>By default, non-admin users cannot schedule workloads here</td><td>Where users' services and DTR replicas run</td></tr>
<tr><td>Needs more RAM and CPU; keep an odd number</td><td>Scale out as needed</td></tr>
</tbody></table>
<p><b>ucp-agent</b> runs as a global service on every node and makes sure the right UCP components run there. Admin settings control "Allow administrators to deploy containers on UCP managers or nodes running DTR" and "Allow users to schedule on all nodes"; both are best left off in production.</p>`},
{l:'Advanced', t:'Using your own certificates with UCP and DTR', h:`
<p>By default UCP and DTR use certificates from their own internal CAs, which browsers and engines do not trust. To use certificates from your company or a public CA:</p>
<ul>
<li><b>UCP</b>: Admin Settings, Certificates. Upload the CA (<code>ca.pem</code>), the server certificate with the full chain (<code>cert.pem</code>) and the private key (<code>key.pem</code>). At install time, put them in the <code>ucp-controller-server-certs</code> volume on each manager and pass <code>--external-server-cert</code>. The certificate must list every name and IP clients use (SANs, also passed with <code>--san</code>).</li>
<li><b>DTR</b>: System, General, Domain and proxies, then upload the TLS certificate, key and CA. At install or reconfigure time: <code>--dtr-cert</code>, <code>--dtr-key</code>, <code>--dtr-ca</code>.</li>
<li>Engines that pull from DTR must trust the CA: copy it to <code>/etc/docker/certs.d/dtr.example.com/ca.crt</code> or into the OS trust store and restart Docker.</li>
<li>These external certificates replace only the user-facing ones; internal mTLS between UCP components still uses UCP's own CAs.</li>
</ul>`}
],
scen:[
{t:'Stop unknown images reaching production', s:'A security audit finds developers deploying images straight from Docker Hub.', d:'Enable "Run only signed images" in UCP and require signatures from the CI team. Sign in the pipeline with a delegation key. Optionally block pulls from outside registries at the network level and mirror approved images into DTR.'},
{t:'Database password in an environment variable', s:'A compose file has <code>POSTGRES_PASSWORD=hunter2</code>, visible in <code>docker inspect</code> and in Git.', d:'Create a swarm secret and use <code>POSTGRES_PASSWORD_FILE=/run/secrets/db_pass</code>. Remove the variable, rotate the leaked password, and scrub it from Git history.'},
{t:'Contractors need limited access', s:'A contractor team must deploy to a staging area only and must not see production.', d:'Create a team (synced from an LDAP group), a collection <code>/Shared/staging</code> with its own nodes, and grant the team Restricted Control on that collection only. They download client bundles; every command is limited by the grant.'},
{t:'Join token leaked in a chat', s:'Someone pasted the manager join command in a public channel.', d:'Rotate immediately: <code>docker swarm join-token --rotate manager</code>. Existing nodes are not affected. Check <code>docker node ls</code> for unknown nodes and remove them.'},
{t:'Browser warnings on the UCP login page', s:'Users get certificate warnings and engines fail to pull from DTR with x509 errors.', d:'Replace the default certificates with ones from the corporate CA (UCP admin settings, DTR settings), covering all host names, and distribute the CA to engines under /etc/docker/certs.d.'}
],
labs:[
{t:'Swarm secrets end to end', g:'Any swarm (even one node). 20 minutes.', s:`
<ol class="steps">
<li><pre>printf 'v1-password' | docker secret create app_pass -
docker service create --name s1 --secret app_pass alpine sleep 1d
docker exec $(docker ps -q -f name=s1) cat /run/secrets/app_pass
docker exec $(docker ps -q -f name=s1) mount | grep secrets      # tmpfs</pre></li>
<li>Try <code>docker secret rm app_pass</code> while it is in use. Read the error.</li>
<li>Rotate: <pre>printf 'v2-password' | docker secret create app_pass_v2 -
docker service update --secret-rm app_pass --secret-add source=app_pass_v2,target=app_pass s1</pre></li>
<li><code>docker service inspect s1</code>: no value is visible anywhere.</li>
</ol>`},
{t:'Content trust', g:'A Docker Hub account and a repository you own. 20 minutes.', s:`
<ol class="steps">
<li>With content trust off, push an unsigned tag: <pre>docker tag alpine YOURNAME/trust-test:unsigned
docker push YOURNAME/trust-test:unsigned</pre></li>
<li>Turn it on and push a signed tag. Choose passphrases for the root and repository keys when asked. <pre>export DOCKER_CONTENT_TRUST=1
docker tag alpine YOURNAME/trust-test:1
docker push YOURNAME/trust-test:1</pre></li>
<li><pre>docker pull YOURNAME/trust-test:1          # verified
docker pull YOURNAME/trust-test:unsigned   # refused: no trust data
docker trust inspect --pretty YOURNAME/trust-test:1
ls ~/.docker/trust/private</pre></li>
<li>Generate a key, add yourself as a signer, sign a second tag, and inspect again.</li>
</ol>
<p class="note">Docker has been retiring content trust on Docker Hub. If signing there no longer works when you try this, read the command output examples in the Docker docs instead: the exam tests the commands and concepts.</p>`},
{t:'Harden a container', g:'15 minutes.', s:`
<ol class="steps">
<li><pre>docker run --rm alpine sh -c 'grep Cap /proc/self/status'
docker run --rm --cap-drop ALL alpine sh -c 'grep Cap /proc/self/status'
docker run --rm --cap-drop ALL alpine chown nobody /tmp     # fails: no CAP_CHOWN</pre></li>
<li><pre>docker run --rm --read-only alpine touch /x               # fails
docker run --rm --read-only --tmpfs /tmp alpine touch /tmp/x
docker run --rm --user 1000:1000 alpine id</pre></li>
<li>Compare <code>docker run --rm --privileged alpine ls /dev | wc -l</code> with a normal container.</li>
</ol>`},
{t:'Swarm certificates and tokens', g:'Swarm from Domain 1. 15 minutes.', s:`
<ol class="steps">
<li><pre>docker swarm update --cert-expiry 48h
docker info | grep -A3 "CA Configuration"
sudo openssl x509 -in /var/lib/docker/swarm/certificates/swarm-node.crt -noout -subject -enddate</pre> Read the OU (role) and CN (node ID).</li>
<li><pre>docker swarm join-token --rotate worker
docker swarm update --autolock=true
sudo systemctl restart docker &amp;&amp; docker node ls    # locked
docker swarm unlock</pre></li>
</ol>`}
],
traps:[
'Containers run as root by default; without user namespaces it is the same UID 0 as on the host.',
'Swarm node-to-node control traffic uses mutual TLS by default; overlay data does not.',
'Swarm node certificates rotate every 90 days by default.',
'Secrets are mounted at /run/secrets/NAME in tmpfs; they are for services only, max 500 KB.',
'docker secret inspect never shows the value. Secrets cannot be updated, only replaced.',
'<code>DOCKER_CONTENT_TRUST=1</code> is a client environment variable; it is not a daemon.json setting.',
'The root key should be kept offline; snapshot and timestamp keys are usually held by Notary.',
'A grant = subject + role + resource set (collection or namespace).',
'Restricted Control blocks risky options such as host bind mounts, privileged mode and exec.',
'Client bundle commands run with the bundle owner\'s permissions, not as admin.',
'The CA used by external UCP certificates must be trusted by engines (certs.d) for pulls from DTR.'
],
qs:[
{q:'What is the swarm default for node certificate rotation?', o:['30 days','90 days','1 year','Never'], a:1, e:'Change it with docker swarm update --cert-expiry.'},
{q:'Which statements about swarm security by default are true? (Choose two.)', o:['Management traffic between nodes uses mutual TLS','The Raft log is encrypted at rest','Overlay application traffic is encrypted with IPsec','Managers are locked after restart'], a:[0,1], e:'Overlay data needs --opt encrypted; autolock must be enabled explicitly.'},
{q:'What does the first part of a swarm join token after SWMTKN-1 contain?', o:['The node\'s role','A digest of the swarm root CA certificate','The manager\'s IP address','The expiry date'], a:1, e:'The joining node uses it to verify the manager\'s CA; the second part is the secret.'},
{q:'A worker join token has leaked. What do you do?', o:['docker swarm join-token --rotate worker','docker swarm leave --force on all workers','docker swarm ca --rotate only','Nothing; tokens expire hourly'], a:0, e:'Rotation invalidates the old token. Existing nodes are unaffected.'},
{q:'Where does a swarm secret named db_pass appear inside a Linux container?', o:['/run/secrets/db_pass','/etc/secrets/db_pass','As the environment variable DB_PASS','/var/lib/docker/secrets/db_pass'], a:0, e:'In an in-memory tmpfs mount.'},
{q:'Which statements about Docker secrets are true? (Choose two.)', o:['They are stored encrypted in the Raft log','They are only sent to nodes running tasks that use them','They can be used with docker run without swarm','docker secret inspect shows the value'], a:[0,1], e:'Secrets are for swarm services; inspect never shows the value.'},
{q:'How do you change the value of an existing secret used by a service?', o:['docker secret update db_pass','Create a new secret and swap it with docker service update --secret-rm / --secret-add','Edit /run/secrets/db_pass in the container','docker secret rm db_pass while the service runs, then recreate it'], a:1, e:'Secrets are immutable and cannot be removed while in use.'},
{q:'How do you enable Docker Content Trust for your shell session?', o:['export DOCKER_CONTENT_TRUST=1','Add "content-trust": true to daemon.json','docker trust enable','docker login --trust'], a:0, e:'It is a client setting. UCP can enforce signed images cluster-wide.'},
{q:'Which content trust key should be kept offline?', o:['Root key','Timestamp key','Snapshot key','Delegation key'], a:0, e:'The root key signs other keys; losing it is hard to recover from.'},
{q:'Which command adds a person as an authorised signer for a repository?', o:['docker trust signer add --key alice.pub alice reg/app','docker trust key add alice reg/app','docker sign add alice','docker trust delegate alice'], a:0, e:'Then they sign with docker trust sign.'},
{q:'In DTR, how do you make every new push of a repository get scanned?', o:['Enable scanning globally and set the repository to scan on push','Set DOCKER_SCAN=1 on clients','Add a HEALTHCHECK','Enable immutable tags'], a:0, e:'Scanning must be enabled in system settings first; then scan on push per repository.'},
{q:'What is a grant in UCP RBAC?', o:['A subject, a role and a resource set','A user and a password','A team and a node','A collection and a label'], a:0, e:'For example: team "payments" + Restricted Control + collection /prod/payments.'},
{q:'Which built-in role lets users create and edit resources but not run privileged containers or bind-mount host paths?', o:['View Only','Restricted Control','Full Control','Scheduler'], a:1, e:'Full Control would allow those risky options.'},
{q:'In UCP, what is a collection?', o:['A group of users','A hierarchical set of swarm resources (nodes, services, secrets...) used in grants','A list of images','A Kubernetes namespace'], a:1, e:'Kubernetes resources use namespaces as their resource sets.'},
{q:'When integrating UCP with Active Directory, which attribute usually holds the login name?', o:['sAMAccountName','uid','cn only','mailNickname'], a:0, e:'OpenLDAP usually uses uid.'},
{q:'What is in a UCP client bundle? (Choose three.)', o:['The user\'s certificate and private key','The UCP CA certificate','env.sh / env.ps1 scripts','The admin password'], a:[0,1,2], e:'Also kube.yml for kubectl.'},
{q:'You load a client bundle for user Bob and run docker service create. With whose permissions does it run?', o:['Bob\'s','The UCP admin\'s','root on the manager','Anonymous'], a:0, e:'The certificate identifies Bob; his grants decide what is allowed.'},
{q:'Which statement about UCP managers and workers is true?', o:['DTR replicas should run on managers','Managers run the UCP control plane (controller, auth, etcd, CAs); workers run ucp-agent and ucp-proxy and the workloads','Workers store the UCP key-value data','Managers cannot run Kubernetes components'], a:1, e:'By default non-admins cannot schedule on managers.'},
{q:'Engines get "x509: certificate signed by unknown authority" pulling from DTR after you installed a company certificate. What fixes it?', o:['Copy the company CA to /etc/docker/certs.d/DTR_HOST/ca.crt on each engine','Disable content trust','Re-run docker login with --insecure','Restart DTR'], a:0, e:'Or add it to the OS trust store and restart Docker.'},
{q:'Which run options reduce a container\'s privileges? (Choose three.)', o:['--cap-drop ALL','--read-only','--security-opt no-new-privileges','--privileged'], a:[0,1,2], e:'--privileged does the opposite.'}
],
ch:[
{t:'Create a secret from the file ./api.key, mount it in service "api" as /run/secrets/key.pem readable only by its owner, then prove the value is not visible in inspect.', s:`<pre>docker secret create api_key ./api.key
docker service create --name api \\
  --secret source=api_key,target=key.pem,mode=0400 myapi:1.0
docker service inspect -f '{{json .Spec.TaskTemplate.ContainerSpec.Secrets}}' api</pre>`},
{t:'Change the swarm certificate lifetime to 30 days, rotate the manager join token, and turn on autolock. Save the unlock key.', s:`<pre>docker swarm update --cert-expiry 720h
docker swarm join-token --rotate manager
docker swarm update --autolock=true      # prints the unlock key; store it in a password vault
docker swarm unlock-key -q</pre>`},
{t:'Run a container as UID 1001, with no Linux capabilities except binding to low ports, a read-only filesystem and a writable /tmp.', s:`<pre>docker run -d --name hardened --user 1001 \\
  --cap-drop ALL --cap-add NET_BIND_SERVICE \\
  --read-only --tmpfs /tmp \\
  --security-opt no-new-privileges myweb:1.0</pre>`},
{t:'Use a UCP client bundle on Linux and confirm commands go to UCP.', s:`<pre>unzip ucp-bundle-alice.zip -d bundle &amp;&amp; cd bundle
eval "$(&lt;env.sh)"
docker version --format '{{.Server.Version}}'    # UCP version string
docker node ls
kubectl get nodes</pre>`},
{t:'Describe how to grant the "web-team" read-write access to services in /Shared/web, but only view access to /Shared/db.', s:`<p>In UCP: Access Control, Grants, Create grant. Grant 1: subject team <b>web-team</b>, role <b>Restricted Control</b> (or Full Control), resource set collection <b>/Shared/web</b>. Grant 2: subject <b>web-team</b>, role <b>View Only</b>, collection <b>/Shared/db</b>. Resources are placed in the collections with the label <code>com.docker.ucp.access.label=/Shared/web</code>.</p>`}
]
});
