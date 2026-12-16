DCA.domains.push({
id:'networking', n:4, name:'Networking', w:15,
why:'How containers find and reach each other and the outside world: drivers, port publishing, DNS, overlay networks, the routing mesh, and the Kubernetes network model.',
obj:[
'Create a Docker bridge network for a developer to use for their containers',
'Troubleshoot container and engine logs to understand a connectivity issue between containers',
'Publish a port so that an application is accessible externally',
'Identify which IP and port a container is externally accessible on',
'Describe the different types and use cases for the built-in network drivers',
'Understand the Container Network Model and how it interfaces with the Docker engine and network and IPAM drivers',
'Configure Docker to use external DNS',
'Use Docker to load balance HTTP/HTTPS traffic to an application (layer 7 load balancing with Docker Enterprise)',
'Understand and describe the types of traffic that flow between the Docker engine, registry and UCP controllers',
'Deploy a service on a Docker overlay network',
'Describe the difference between "host" and "ingress" port publishing modes',
'Describe how to route traffic to Kubernetes pods using ClusterIP and NodePort services',
'Describe the Kubernetes container network model'
],
learn:[
{l:'Basics', t:'The default networks', h:`
<pre>docker network ls
NETWORK ID     NAME      DRIVER    SCOPE
a1b2c3d4e5f6   bridge    bridge    local
b2c3d4e5f6a1   host      host      local
c3d4e5f6a1b2   none      null      local</pre>
<p>A container started with no <code>--network</code> joins the default <b>bridge</b> network (Linux bridge <code>docker0</code>, usually 172.17.0.0/16). It gets a private IP, reaches the internet through NAT, and is reachable from outside only through published ports.</p>`},
{l:'Basics', t:'The built-in drivers', h:`
<table class="stack"><thead><tr><th>Driver</th><th>What it does</th><th>Use it for</th></tr></thead><tbody>
<tr><td>bridge</td><td>Private network on one host behind NAT</td><td>Containers on a single host; the default</td></tr>
<tr><td>host</td><td>No network isolation; the container uses the host's interfaces directly. <code>-p</code> is ignored.</td><td>Maximum network performance, apps that need many ports. Linux only.</td></tr>
<tr><td>none</td><td>Only a loopback interface</td><td>Batch jobs that must have no network</td></tr>
<tr><td>overlay</td><td>Virtual network across many hosts using VXLAN; needs swarm</td><td>Swarm services talking across nodes</td></tr>
<tr><td>macvlan</td><td>Each container gets its own MAC and IP on the physical LAN</td><td>Legacy apps that expect to be on the LAN, network monitoring</td></tr>
<tr><td>ipvlan</td><td>Like macvlan but containers share the parent's MAC (L2 or L3 mode)</td><td>Where switches limit MAC addresses per port</td></tr>
</tbody></table>
<p>Third-party <b>network plugins</b> (for example Weave, Calico, Cisco) add more drivers.</p>`},
{l:'Basics', t:'User-defined bridge networks', h:`
<pre>docker network create devnet
docker network create -d bridge --subnet 10.10.0.0/24 --gateway 10.10.0.1 --ip-range 10.10.0.128/25 devnet2
docker run -d --name db --network devnet postgres:16
docker run -d --name api --network devnet myapi     # can reach "db" by name
docker network connect devnet2 api                  # a container can be on several networks
docker network disconnect devnet2 api
docker network inspect devnet
docker network rm devnet2
docker network prune</pre>
<p>Why developers should use a user-defined bridge instead of the default one:</p>
<ul>
<li><b>Automatic DNS</b>: containers resolve each other by name and alias through Docker's embedded DNS server at <b>127.0.0.11</b>. On the default bridge only IPs work (or the legacy <code>--link</code>).</li>
<li><b>Better isolation</b>: only containers on that network can talk to each other.</li>
<li>Connect and disconnect running containers on the fly.</li>
<li><code>--internal</code> makes a network with no route to the outside world.</li>
</ul>`},
{l:'Core', t:'Publishing ports and finding where an app is reachable', h:`
<pre>docker run -d -p 8080:80 nginx                  # host 8080 to container 80, on all host IPs
docker run -d -p 127.0.0.1:8080:80 nginx        # only on localhost
docker run -d -p 80 nginx                       # random host port (from the ephemeral range)
docker run -d -P nginx                          # every EXPOSEd port to a random host port
docker run -d -p 53:53/udp dns-server
docker run -d -p 8000-8010:8000-8010 app        # ranges

docker port web                                 # 80/tcp -> 0.0.0.0:8080
docker ps                                       # PORTS column
docker inspect -f '{{json .NetworkSettings.Ports}}' web
docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' web</pre>
<p>Externally the app is reachable on <b>the host's IP</b> and the <b>host port</b>. The container's own IP (172.17.x.x) is only reachable from the host itself and other containers on the same network. Docker implements publishing with iptables NAT rules (the DOCKER chain) plus the userland <code>docker-proxy</code>.</p>`},
{l:'Core', t:'The Container Network Model (CNM)', h:`
<p>CNM is Docker's design for container networking, implemented by <b>libnetwork</b>. It has three building blocks:</p>
<ul>
<li><b>Sandbox</b>: a container's isolated network stack (a network namespace): interfaces, routing table, DNS settings.</li>
<li><b>Endpoint</b>: a virtual interface (one end of a veth pair) that joins a sandbox to a network. A container on two networks has two endpoints.</li>
<li><b>Network</b>: a group of endpoints that can talk to each other directly, implemented by a Linux bridge, a VXLAN overlay, a VLAN and so on.</li>
</ul>
<div class="arch"><span>Docker engine</span><em>→</em><span>libnetwork (CNM)</span><em>→</em><span>network driver</span><em>+</em><span>IPAM driver</span></div>
<p><b>Network drivers</b> create the actual networks (native: bridge, overlay, macvlan, host, none, ipvlan; remote: plugins). <b>IPAM drivers</b> hand out subnets and IP addresses; the default IPAM is built in, and plugins (for example Infoblox) can replace it with <code>--ipam-driver</code>. Kubernetes uses a different model, <b>CNI</b>.</p>`},
{l:'Core', t:'DNS inside containers', h:`
<ul>
<li>On the <b>default bridge</b>, a container gets a copy of the host's <code>/etc/resolv.conf</code> (localhost entries removed; if nothing is left, Google's 8.8.8.8 and 8.8.4.4 are used).</li>
<li>On <b>user-defined</b> networks the container's resolv.conf points at the embedded DNS server <b>127.0.0.11</b>. It answers container names, aliases and service names itself and forwards everything else to the external DNS servers.</li>
</ul>
<pre># per container
docker run --dns 10.0.0.2 --dns 1.1.1.1 --dns-search corp.local --dns-option ndots:2 alpine cat /etc/resolv.conf
docker run --add-host legacy-db:10.0.5.20 alpine cat /etc/hosts
docker run --network devnet --network-alias search es:8

# for every container (daemon.json, then restart)
{ "dns": ["10.0.0.2", "1.1.1.1"], "dns-search": ["corp.local"] }</pre>
<p>Swarm services use <code>--dns</code>, <code>--dns-search</code> and <code>--host</code> (instead of --add-host).</p>`},
{l:'Core', t:'Overlay networks and swarm service discovery', h:`
<pre>docker network create -d overlay --attachable appnet
docker network create -d overlay --opt encrypted --subnet 10.20.0.0/24 securenet
docker service create --name api --network appnet --replicas 3 myapi
docker service create --name web --network appnet -p 80:80 nginx    # web can call http://api</pre>
<ul>
<li>When you init a swarm, Docker creates the <b>ingress</b> overlay network (for the routing mesh) and the <b>docker_gwbridge</b> bridge (connects overlay networks to the host's physical network).</li>
<li>Overlay networks span nodes but are created on a worker only when a task that needs them is scheduled there.</li>
<li><code>--attachable</code> lets standalone containers (<code>docker run --network appnet</code>) join; otherwise only services can.</li>
<li>Control-plane traffic is always encrypted; <b>data</b> between containers on an overlay is <b>not</b>, unless you add <code>--opt encrypted</code> (IPsec, some CPU cost, not on Windows).</li>
<li>Needed ports: 7946 TCP/UDP and 4789 UDP between all nodes; IP protocol 50 (ESP) for encrypted overlays.</li>
<li><b>Service discovery</b>: each service gets a <b>virtual IP (VIP)</b>. Its name resolves to the VIP, and IPVS load-balances connections across healthy tasks. <code>tasks.api</code> resolves to all task IPs. With <code>--endpoint-mode dnsrr</code> there is no VIP: the name returns task IPs in round robin (cannot be combined with ingress-mode published ports).</li>
</ul>`},
{l:'Core', t:'Ingress versus host publishing mode', h:`
<table class="stack"><thead><tr><th></th><th>ingress (default)</th><th>host</th></tr></thead><tbody>
<tr><td>Syntax</td><td><code>-p 8080:80</code> or <code>--publish published=8080,target=80</code></td><td><code>--publish published=8080,target=80,mode=host</code></td></tr>
<tr><td>Port opened on</td><td><b>Every</b> swarm node, even those without a task</td><td>Only nodes where a task runs</td></tr>
<tr><td>Load balancing</td><td>Routing mesh (IPVS) to any task in the swarm</td><td>None from Docker; traffic goes to the local task</td></tr>
<tr><td>Limits</td><td>Client source IP is hidden by the mesh</td><td>Only one task per node can bind that port; use with global mode or max-per-node</td></tr>
<tr><td>Typical use</td><td>Simple, any node can take traffic</td><td>Your own external load balancer, need for client IPs, best performance</td></tr>
</tbody></table>`},
{l:'Advanced', t:'Layer 7 load balancing (Interlock in UCP/MKE)', h:`
<p>The routing mesh balances at layer 4 (TCP). To route <b>by host name or URL path</b> (app1.example.com and app2.example.com on the same port 443), UCP provides <b>layer 7 routing</b> (Interlock 2, which replaced the older HTTP Routing Mesh). An admin enables it in Admin Settings, Layer 7 Routing. It runs three services: <b>interlock</b> (watches the swarm API), <b>interlock-extension</b> (writes the proxy configuration) and <b>interlock-proxy</b> (NGINX that takes the traffic).</p>
<pre>docker network create -d overlay demo
docker service create --name app1 --network demo \\
  --label com.docker.lb.hosts=app1.example.com \\
  --label com.docker.lb.network=demo \\
  --label com.docker.lb.port=8080 \\
  myorg/app1:1.0</pre>
<p>Other labels add TLS (<code>com.docker.lb.ssl_cert</code>, <code>com.docker.lb.ssl_key</code> with secrets), sticky sessions (<code>com.docker.lb.sticky_session_cookie</code>), path routing (<code>com.docker.lb.context_root</code>) and redirects. Point DNS for app1.example.com at the nodes (or a load balancer) running the proxy. In Kubernetes the same job is done by an <b>Ingress controller</b>.</p>`},
{l:'Advanced', t:'Traffic between the engine, registry and UCP', h:`
<table class="stack"><thead><tr><th>Traffic</th><th>Path</th><th>Protection</th></tr></thead><tbody>
<tr><td>Users and CLI to UCP</td><td>Browser, docker CLI with a client bundle, kubectl → UCP managers on 443 (Docker API and UI) and 6443 (Kubernetes API)</td><td>TLS; client bundles use mutual TLS</td></tr>
<tr><td>UCP to engines</td><td>UCP controller → ucp-proxy on each node (12376) → local engine socket</td><td>Mutual TLS with UCP's internal CAs</td></tr>
<tr><td>Swarm management</td><td>Nodes ↔ managers on 2377</td><td>Mutual TLS (swarm CA)</td></tr>
<tr><td>Gossip and discovery</td><td>Node ↔ node on 7946 TCP/UDP</td><td>Encrypted</td></tr>
<tr><td>Container data on overlays</td><td>Node ↔ node on 4789 UDP (VXLAN)</td><td>Plain unless <code>--opt encrypted</code> (IPsec)</td></tr>
<tr><td>Image push and pull</td><td>Engine → DTR on 443</td><td>HTTPS; DTR issues tokens after checking the user with UCP (single sign-on)</td></tr>
<tr><td>DTR to UCP</td><td>DTR → UCP on 443 for authentication</td><td>TLS</td></tr>
<tr><td>Internal UCP components</td><td>Managers on 12379 to 12387 (etcd key-value store, CAs, auth)</td><td>Mutual TLS</td></tr>
</tbody></table>`},
{l:'Advanced', t:'Troubleshooting connectivity', h:`
<ol class="steps">
<li>Are both containers on the same network? <code>docker network inspect appnet</code> lists attached containers. Containers on different bridge networks cannot talk.</li>
<li>Using names? On the default bridge, names do not resolve.</li>
<li>Test from inside with a toolbox container: <pre>docker run --rm -it --network appnet nicolaka/netshoot
nslookup api ; curl -v http://api:8080 ; ping -c2 tasks.api</pre></li>
<li>Is the app listening on 0.0.0.0, not 127.0.0.1 inside the container? <code>docker exec web ss -lntp</code></li>
<li>Published port correct? <code>docker port web</code>, and is the host firewall open?</li>
<li>Overlay problems across nodes: open 7946 and 4789 between nodes; check MTU (overlays add about 50 bytes of headers, set <code>--opt com.docker.network.driver.mtu=1450</code> on clouds with a 1500 MTU or lower).</li>
<li>Read logs: <code>docker logs</code>, <code>docker service logs</code>, and the engine log <code>journalctl -u docker</code> (look for "memberlist", "netlink" or "iptables" errors). Check <code>sysctl net.ipv4.ip_forward</code> is 1.</li>
</ol>`},
{l:'Advanced', t:'Kubernetes networking', h:`
<p>The Kubernetes network model has three rules:</p>
<ul>
<li>Every <b>pod</b> gets its own IP address. Containers in a pod share it and talk over localhost.</li>
<li>Every pod can reach every other pod on any node <b>without NAT</b>.</li>
<li>Agents on a node (kubelet) can reach all pods on that node.</li>
</ul>
<p>A <b>CNI plugin</b> implements this; UCP/MKE ships <b>Calico</b> by default. <b>NetworkPolicies</b> then restrict which pods may talk.</p>
<p>Pods come and go, so you reach them through a <b>Service</b>, which selects pods by label and gives a stable address. kube-proxy programs iptables or IPVS rules for it.</p>
<table class="stack"><thead><tr><th>Service type</th><th>Reachable from</th></tr></thead><tbody>
<tr><td>ClusterIP (default)</td><td>Inside the cluster only, on a virtual IP and DNS name such as <code>web.default.svc.cluster.local</code></td></tr>
<tr><td>NodePort</td><td>Outside, on every node's IP at a port from 30000 to 32767. Builds on a ClusterIP.</td></tr>
<tr><td>LoadBalancer</td><td>A cloud load balancer in front of the NodePorts</td></tr>
<tr><td>ExternalName</td><td>A DNS CNAME to an outside name</td></tr>
</tbody></table>
<pre>apiVersion: v1
kind: Service
metadata: {name: web}
spec:
  type: NodePort
  selector: {app: web}
  ports:
  - port: 80          # the service's (ClusterIP) port
    targetPort: 8080  # the container port
    nodePort: 30080   # optional; picked from 30000-32767 if left out</pre>`}
],
scen:[
{t:'A developer\'s microservices cannot find each other', s:'Containers started with plain docker run can ping each other\'s IPs but not names.', d:'They are on the default bridge, which has no name resolution. Create a user-defined bridge (<code>docker network create devnet</code>) and run them with <code>--network devnet</code>. Names now resolve through 127.0.0.11.'},
{t:'Mainframe allow-lists IP addresses', s:'A legacy system only accepts connections from specific LAN IPs, one per application.', d:'Use a macvlan network on the server\'s LAN interface with a reserved IP range, and give each container a fixed <code>--ip</code>. The mainframe sees a normal LAN host. (The host itself cannot reach its macvlan containers without extra setup.)'},
{t:'Two web apps, one IP, one port', s:'shop.example.com and blog.example.com must both be on 443 of the same cluster.', d:'Layer 7 routing: enable Interlock in UCP and label each service with <code>com.docker.lb.hosts</code> and <code>com.docker.lb.port</code>. In Kubernetes, an Ingress with two host rules.'},
{t:'Audit needs real client IPs', s:'Access logs show only internal 10.0.x.x addresses for a published swarm service.', d:'The ingress routing mesh hides the source IP. Publish with <code>mode=host</code> on a global service (one task per node) behind an external load balancer that adds X-Forwarded-For or uses proxy protocol.'},
{t:'Compliance: encrypt data in transit', s:'A payment service sends card data between containers on different nodes.', d:'Swarm encrypts its control plane, but overlay data is plain by default. Create the network with <code>--opt encrypted</code>, and allow ESP (IP protocol 50) between nodes.'}
],
labs:[
{t:'Default bridge versus user-defined bridge', g:'One host. 15 minutes.', s:`
<ol class="steps">
<li><pre>docker run -d --name a alpine sleep 1d
docker run -d --name b alpine sleep 1d
docker exec a ping -c1 b            # fails: no DNS on the default bridge
docker exec a ping -c1 $(docker inspect -f '{{.NetworkSettings.IPAddress}}' b)   # works</pre></li>
<li><pre>docker network create devnet
docker network connect devnet a
docker network connect devnet b
docker exec a ping -c1 b            # works now
docker exec a cat /etc/resolv.conf  # nameserver 127.0.0.11</pre></li>
<li>Create an <code>--internal</code> network, attach a container only to it, and try <code>wget -qO- example.com</code>.</li>
</ol>`},
{t:'Publishing and finding ports', g:'15 minutes.', s:`
<ol class="steps">
<li><pre>docker run -d --name w1 -p 8080:80 nginx
docker run -d --name w2 -P nginx
docker run -d --name w3 -p 127.0.0.1:8082:80 nginx
docker port w2
docker ps --format '{{.Names}} {{.Ports}}'</pre></li>
<li>From another machine, try each host port. Which one fails, and why?</li>
<li><pre>docker run -d --name w4 --network host nginx</pre> Try <code>curl localhost</code>; note <code>docker port w4</code> shows nothing.</li>
<li>Look at the NAT rules: <code>sudo iptables -t nat -L DOCKER -n</code></li>
</ol>`},
{t:'Overlay network and routing mesh', g:'Needs the 3-node swarm from Domain 1. 30 minutes.', s:`
<ol class="steps">
<li><pre>docker network create -d overlay --attachable appnet
docker service create --name whoami --network appnet --replicas 3 -p 8000:80 traefik/whoami
for i in 1 2 3 4 5 6; do curl -s NODE_IP:8000 | grep Hostname; done</pre> Responses rotate between tasks.</li>
<li><pre>docker run --rm --network appnet alpine nslookup whoami
docker run --rm --network appnet alpine nslookup tasks.whoami</pre> One VIP versus three task IPs.</li>
<li>Switch to host mode and compare: <pre>docker service update --publish-rm 8000 --publish-add published=8000,target=80,mode=host whoami</pre> Now only nodes with a task answer, and you cannot have two tasks on one node.</li>
<li><code>docker network inspect ingress</code> and <code>docker network ls</code>: find docker_gwbridge.</li>
</ol>`},
{t:'Custom DNS', g:'10 minutes.', s:`
<ol class="steps">
<li><pre>docker run --rm --dns 1.1.1.1 --dns-search example.com alpine cat /etc/resolv.conf
docker run --rm --add-host legacy:10.0.5.20 alpine cat /etc/hosts</pre></li>
<li>Set <code>"dns": ["1.1.1.1"]</code> in daemon.json, restart Docker, and check a new container on the default bridge.</li>
</ol>`},
{t:'Kubernetes services', g:'Docker Desktop Kubernetes, kind or minikube. 20 minutes.', s:`
<ol class="steps">
<li><pre>kubectl create deployment web --image=nginx --replicas=2
kubectl expose deployment web --port=80 --type=ClusterIP
kubectl run tmp --rm -it --image=busybox -- wget -qO- http://web</pre></li>
<li><pre>kubectl expose deployment web --name=web-np --port=80 --type=NodePort
kubectl get svc web-np</pre> Open http://NODE_IP:NODEPORT.</li>
<li><code>kubectl get endpoints web</code>: the pod IPs behind the service.</li>
</ol>`}
],
traps:[
'The default bridge has no automatic DNS by container name; user-defined networks do.',
'Port publishing is ignored with <code>--network host</code>.',
'EXPOSE alone publishes nothing. <code>-P</code> publishes all exposed ports to random host ports.',
'Ingress mode opens the port on every swarm node; host mode only where a task runs.',
'Overlay data is not encrypted by default; the swarm control plane is.',
'Only services can join an overlay network unless it was created with <code>--attachable</code>.',
'<code>--endpoint-mode dnsrr</code> cannot be used with ingress-published ports.',
'The embedded DNS server is 127.0.0.11.',
'Overlay networks need 2377 (managers), 7946 TCP/UDP and 4789 UDP open.',
'NodePort range is 30000 to 32767; ClusterIP is reachable only inside the cluster.',
'In CNM: sandbox = network namespace, endpoint = veth interface, network = group of endpoints.'
],
qs:[
{q:'Which network do containers join when started without --network?', o:['host','none','bridge (docker0)','ingress'], a:2, e:'The default bridge network.'},
{q:'A developer wants containers on one host to reach each other by name. What should they create?', o:['A user-defined bridge network','A macvlan network','Nothing: the default bridge resolves names','A host network'], a:0, e:'User-defined networks use the embedded DNS server; the default bridge does not.'},
{q:'Which address is the embedded DNS server inside containers on user-defined networks?', o:['127.0.0.1','127.0.0.11','172.17.0.1','8.8.8.8'], a:1, e:'127.0.0.11 resolves container and service names and forwards other queries.'},
{q:'A container runs with <code>--network host -p 8080:80</code>. What happens?', o:['Traffic to host port 8080 reaches container port 80','The -p option is ignored; the app is reachable on the port it listens on (80)','The container fails to start','Docker creates a NAT rule anyway'], a:1, e:'With host networking there is no separate network namespace, so publishing does not apply.'},
{q:'Which driver gives each container its own MAC address on the physical network?', o:['bridge','overlay','macvlan','host'], a:2, e:'macvlan makes containers look like physical devices on the LAN.'},
{q:'Which command publishes every port listed in the image\'s EXPOSE instructions to random host ports?', o:['docker run -P img','docker run -p all img','docker run --expose-all img','docker run -p 0:0 img'], a:0, e:'Capital -P (--publish-all).'},
{q:'Which commands show the host port mapped to container port 80 of "web"? (Choose two.)', o:['docker port web','docker inspect -f \'{{json .NetworkSettings.Ports}}\' web','docker network ls web','docker service ps web'], a:[0,1], e:'docker ps also shows it in the PORTS column.'},
{q:'In the Container Network Model, what is a sandbox?', o:['A test network','A container\'s isolated network stack (network namespace)','A virtual switch','An IPAM pool'], a:1, e:'Sandbox, endpoint, network are the three CNM building blocks.'},
{q:'Which component of the CNM allocates IP addresses and subnets?', o:['Network driver','IPAM driver','Endpoint','docker-proxy'], a:1, e:'IP Address Management drivers; the default is built in, plugins can replace it.'},
{q:'How do you make every new container use 10.0.0.2 as its DNS server?', o:['Add "dns": ["10.0.0.2"] to daemon.json and restart Docker','Edit /etc/resolv.conf inside the image','docker network create --dns 10.0.0.2','Set DOCKER_DNS=10.0.0.2 on the client'], a:0, e:'Per container, use --dns.'},
{q:'Which networks are created automatically when you initialise a swarm? (Choose two.)', o:['ingress','docker_gwbridge','swarm_default','overlay0'], a:[0,1], e:'ingress carries routing-mesh traffic; docker_gwbridge connects overlays to the host.'},
{q:'How do you let a standalone container (docker run) join an overlay network?', o:['Create the overlay network with --attachable','Use --network-mode swarm','It is not possible','Create it with --scope local'], a:0, e:'Without --attachable, only swarm services can use it.'},
{q:'Is container traffic on an overlay network encrypted by default?', o:['Yes, always with IPsec','No; you must create the network with --opt encrypted','Only on Windows','Only between managers'], a:1, e:'The control plane is encrypted by default; the data plane is not.'},
{q:'A service publishes port 8080 in ingress mode, with 2 tasks on a 5-node swarm. On which nodes does port 8080 answer?', o:['Only the 2 nodes running tasks','All 5 nodes','Only manager nodes','Only the leader'], a:1, e:'The routing mesh opens the port on every node and forwards to a task.'},
{q:'Which statement about host publishing mode is true?', o:['The port is opened on every node','Only one task per node can bind the published port, and only nodes with a task answer','It uses the routing mesh','It requires dnsrr endpoint mode'], a:1, e:'Host mode bypasses the mesh; combine it with global services or max-per-node.'},
{q:'What does the DNS name <code>tasks.api</code> return inside an overlay network?', o:['The service VIP','The IP addresses of all healthy tasks of the service api','The manager IPs','Nothing; it is not valid'], a:1, e:'The plain service name returns the VIP (in vip endpoint mode).'},
{q:'Which UDP port must be open between nodes for overlay data traffic?', o:['2377','4789','7946 only','53'], a:1, e:'VXLAN uses 4789/udp. 7946 (TCP and UDP) is for gossip; 2377/tcp for management.'},
{q:'How do you route app1.example.com and app2.example.com, both on port 443, to different swarm services in UCP?', o:['Layer 7 routing (Interlock) with com.docker.lb.hosts labels','Two ingress ports on 443','macvlan with two IPs per node only','--endpoint-mode dnsrr'], a:0, e:'Interlock routes by Host header using service labels.'},
{q:'In Kubernetes, which service type exposes pods on a port between 30000 and 32767 on every node?', o:['ClusterIP','NodePort','ExternalName','Headless'], a:1, e:'A NodePort service also gets a ClusterIP.'},
{q:'Which statement describes the Kubernetes network model?', o:['Pods on different nodes must use NAT to talk','Every pod has its own IP and can reach every other pod without NAT','Containers in a pod each get their own IP','Only services have IP addresses'], a:1, e:'A CNI plugin (Calico in UCP/MKE) implements this flat network.'}
],
ch:[
{t:'Create a bridge network "qa" with subnet 172.30.0.0/24, start a postgres container named db on it with the fixed IP 172.30.0.10, and prove another container resolves "db".', s:`<pre>docker network create -d bridge --subnet 172.30.0.0/24 qa
docker run -d --name db --network qa --ip 172.30.0.10 -e POSTGRES_PASSWORD=example postgres:16
docker run --rm --network qa alpine nslookup db</pre>`},
{t:'Run nginx reachable only from the host itself on port 9090, then print the mapping.', s:`<pre>docker run -d --name local-web -p 127.0.0.1:9090:80 nginx
docker port local-web</pre>`},
{t:'Create an encrypted overlay network and deploy a 3-replica service on it that other standalone containers can also reach.', s:`<pre>docker network create -d overlay --opt encrypted --attachable secure
docker service create --name api --network secure --replicas 3 traefik/whoami
docker run --rm --network secure alpine wget -qO- http://api</pre>`},
{t:'Deploy a global nginx service that listens on port 80 of each node directly (no routing mesh).', s:`<pre>docker service create --name edge --mode global \\
  --publish published=80,target=80,mode=host nginx</pre>`},
{t:'Create a macvlan network on eth0 for the LAN 192.168.10.0/24 (gateway .1) using only addresses .200 to .207 for containers.', s:`<pre>docker network create -d macvlan \\
  --subnet 192.168.10.0/24 --gateway 192.168.10.1 \\
  --ip-range 192.168.10.200/29 -o parent=eth0 lan
docker run -d --name printer-svc --network lan myapp</pre>`},
{t:'Expose a Kubernetes deployment "api" (container port 8080) inside the cluster on port 80, and from outside on node port 30500.', s:`<pre>apiVersion: v1
kind: Service
metadata: {name: api}
spec:
  type: NodePort
  selector: {app: api}
  ports:
  - {port: 80, targetPort: 8080, nodePort: 30500}</pre>`}
]
});
