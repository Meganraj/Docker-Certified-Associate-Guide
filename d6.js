DCA.domains.push({
id:'storage', n:6, name:'Storage and volumes', w:10,
why:'Where image layers live, which storage driver fits which OS, how to keep data with volumes, sharing storage across nodes, and Kubernetes persistent storage.',
obj:[
'State which graph driver should be used on which OS',
'Demonstrate how to configure devicemapper',
'Compare object storage to block storage, and explain which one is preferable when available',
'Summarise how an application is composed of layers and where those layers reside on the filesystem',
'Describe how volumes are used with Docker for persistent storage',
'Identify the steps you would take to clean up unused images on a filesystem, and on DTR',
'Demonstrate how storage can be used across cluster nodes',
'Describe how to provision persistent storage to a Kubernetes pod using persistentVolumes',
'Describe the relationship between container storage interface drivers, storageClass and persistentVolumes in Kubernetes'
],
learn:[
{l:'Basics', t:'Why containers need volumes', h:`
<p>A container's writable layer is <b>temporary</b>: delete the container and every file it wrote is gone. It is also slow for heavy writes, because of copy-on-write. Anything you want to keep (databases, uploads, logs you care about) belongs <b>outside</b> the container, in a mount.</p>
<table class="stack"><thead><tr><th>Mount type</th><th>Where the data lives</th><th>Use it for</th></tr></thead><tbody>
<tr><td><b>Volume</b></td><td>Managed by Docker in <code>/var/lib/docker/volumes/NAME/_data</code>, or by a volume driver (NFS, cloud disks)</td><td>Persistent app data. The recommended choice.</td></tr>
<tr><td><b>Bind mount</b></td><td>Any host path you choose</td><td>Config files, source code during development</td></tr>
<tr><td><b>tmpfs</b></td><td>Host memory only, never on disk (Linux)</td><td>Sensitive or scratch data</td></tr>
<tr><td>Named pipe</td><td>Windows named pipes</td><td>Windows containers talking to the host engine</td></tr>
</tbody></table>`},
{l:'Basics', t:'Working with volumes', h:`
<pre>docker volume create pgdata
docker volume ls
docker volume inspect pgdata                       # Mountpoint: /var/lib/docker/volumes/pgdata/_data
docker run -d --name db -v pgdata:/var/lib/postgresql/data -e POSTGRES_PASSWORD=example postgres:16
docker run -d --name db2 --mount type=volume,source=pgdata2,target=/var/lib/postgresql/data postgres:16
docker run -d -v /srv/nginx.conf:/etc/nginx/nginx.conf:ro nginx               # bind mount, read-only
docker run -d --mount type=bind,source=/srv/site,target=/usr/share/nginx/html,readonly nginx
docker run -d --mount type=tmpfs,target=/cache,tmpfs-size=64m myapp
docker volume rm pgdata
docker volume prune                                # unused anonymous volumes (add -a for named ones too)</pre>
<ul>
<li><code>-v</code> and <code>--mount</code> do the same job. <code>--mount</code> is explicit key=value and the only syntax for services. Difference: for a bind mount, <code>-v</code> <b>creates</b> a missing host directory, <code>--mount</code> <b>fails</b> with an error.</li>
<li>A named volume that does not exist is created automatically on <code>docker run</code>.</li>
<li>When an <b>empty volume</b> is mounted over a directory that has files in the image, Docker copies those files into the volume first. Bind mounts do not do this: they hide the image's files.</li>
<li><b>Anonymous volumes</b> (<code>-v /data</code>, or a Dockerfile VOLUME) get a random name. They are removed with <code>docker rm -v</code> or when a <code>--rm</code> container exits. Named volumes are never removed automatically.</li>
<li>Share between containers: <code>--volumes-from db</code>. Back up a volume: <code>docker run --rm --volumes-from db -v "$(pwd)":/backup alpine tar czf /backup/db.tgz /var/lib/postgresql/data</code></li>
</ul>`},
{l:'Core', t:'Where layers live on disk', h:`
<p>An application image is a stack of read-only layers; a container adds one writable layer. With overlay2, everything is under <code>/var/lib/docker</code> (or your <code>data-root</code>):</p>
<table class="stack"><thead><tr><th>Path</th><th>Contents</th></tr></thead><tbody>
<tr><td>/var/lib/docker/overlay2/LAYER_ID/diff</td><td>The files of that layer</td></tr>
<tr><td>/var/lib/docker/overlay2/LAYER_ID/lower</td><td>Shortened IDs of the layers below it</td></tr>
<tr><td>/var/lib/docker/overlay2/ID/merged, work</td><td>For a running container: the combined view it sees, and overlayfs's work folder</td></tr>
<tr><td>/var/lib/docker/overlay2/l/</td><td>Short symbolic links to layers (keeps mount options short)</td></tr>
<tr><td>/var/lib/docker/image/overlay2/</td><td>Image metadata: imagedb (configs) and layerdb (layer chain IDs)</td></tr>
<tr><td>/var/lib/docker/containers/ID/</td><td>Container config, hostname, resolv.conf, json-file logs</td></tr>
<tr><td>/var/lib/docker/volumes/NAME/_data</td><td>Volume data</td></tr>
</tbody></table>
<pre>docker inspect -f '{{json .GraphDriver.Data}}' web     # LowerDir, UpperDir, MergedDir, WorkDir
docker ps -s                                            # SIZE = writable layer, virtual = plus image</pre>`},
{l:'Core', t:'Which storage (graph) driver on which OS', h:`
<table class="stack"><thead><tr><th>Platform</th><th>Driver today</th><th>Older answer you may meet in exam questions</th></tr></thead><tbody>
<tr><td>Ubuntu</td><td>overlay2</td><td>aufs on old kernels</td></tr>
<tr><td>Debian</td><td>overlay2</td><td>aufs, devicemapper</td></tr>
<tr><td>RHEL / CentOS 7.4+ and later</td><td>overlay2 (xfs with ftype=1)</td><td>devicemapper with direct-lvm on CentOS/RHEL 7.x</td></tr>
<tr><td>Fedora</td><td>overlay2</td><td>devicemapper</td></tr>
<tr><td>SLES</td><td>overlay2 or btrfs</td><td>btrfs (SLES's default filesystem)</td></tr>
<tr><td>Windows</td><td>windowsfilter</td><td></td></tr>
</tbody></table>
<p><b>File-level</b> drivers (overlay2, aufs) copy whole files up on write; <b>block-level</b> drivers (devicemapper, btrfs, zfs) copy blocks, which is better for big files with small writes (databases) but uses memory less efficiently. In both cases, write-heavy data should be in volumes, which bypass the storage driver.</p>`},
{l:'Core', t:'Configuring devicemapper in direct-lvm mode', h:`
<p>devicemapper is deprecated and removed in Engine 25, but the exam asks about it. <b>loop-lvm</b> (the default) uses sparse files and is for testing only. <b>direct-lvm</b> uses a real block device as an LVM thin pool and is the production mode.</p>
<pre># Easiest: let Docker set up the thin pool on an empty block device
{
  "storage-driver": "devicemapper",
  "storage-opts": [
    "dm.directlvm_device=/dev/xvdf",
    "dm.thinp_percent=95",
    "dm.thinp_metapercent=1",
    "dm.thinp_autoextend_threshold=80",
    "dm.thinp_autoextend_percent=20",
    "dm.directlvm_device_force=false"
  ]
}</pre>
<pre># Manually
sudo pvcreate /dev/xvdf
sudo vgcreate docker /dev/xvdf
sudo lvcreate --wipesignatures y -n thinpool docker -l 95%VG
sudo lvcreate --wipesignatures y -n thinpoolmeta docker -l 1%VG
sudo lvconvert -y --zero n -c 512K --thinpool docker/thinpool --poolmetadata docker/thinpoolmeta
# autoextend profile /etc/lvm/profile/docker-thinpool.profile:
#   activation { thin_pool_autoextend_threshold=80  thin_pool_autoextend_percent=20 }
sudo lvchange --metadataprofile docker-thinpool docker/thinpool
# daemon.json
{ "storage-driver": "devicemapper",
  "storage-opts": ["dm.thinpooldev=/dev/mapper/docker-thinpool",
                   "dm.use_deferred_removal=true", "dm.use_deferred_deletion=true"] }
sudo systemctl restart docker
docker info    # Storage Driver: devicemapper, Pool Name: docker-thinpool</pre>
<p>Monitor the pool with <code>lvs</code> and <code>docker info</code> (Data Space Used); a full thin pool stops the daemon.</p>`},
{l:'Core', t:'Block, file and object storage', h:`
<table class="stack"><thead><tr><th></th><th>Block</th><th>File</th><th>Object</th></tr></thead><tbody>
<tr><td>Examples</td><td>AWS EBS, SAN LUNs, iSCSI, local disks</td><td>NFS, SMB, EFS</td><td>Amazon S3, Azure Blob, Google Cloud Storage, Swift, MinIO</td></tr>
<tr><td>Access</td><td>Raw blocks; you put a filesystem on top; usually one host at a time</td><td>Shared filesystem over the network</td><td>HTTP API (PUT/GET of whole objects with metadata)</td></tr>
<tr><td>Strengths</td><td>Lowest latency, high IOPS</td><td>Easy sharing between hosts</td><td>Practically unlimited scale, cheap, highly durable, replicated by the provider</td></tr>
<tr><td>Best for</td><td>Databases, storage driver backing, volumes for one node</td><td>Shared content between containers on several nodes</td><td>Registry image layers, backups, static assets</td></tr>
</tbody></table>
<p><b>Exam answer</b>: for DTR/MSR and registry image storage, <b>object storage is preferred when available</b>. Every replica sees the same data over HTTP with no shared filesystem to manage, it scales without resizing, and durability is built in. Block storage is preferred for latency-sensitive workloads such as databases.</p>`},
{l:'Advanced', t:'Storage across cluster nodes', h:`
<p>The default <code>local</code> volume driver creates a volume on <b>the node where the task runs</b>. A swarm service with <code>--mount type=volume,src=data,...</code> gets a separate, empty <code>data</code> volume on every node, and if a task moves to another node its data does not follow.</p>
<p>Options:</p>
<ul>
<li><b>Shared storage through the local driver with NFS options</b>:
<pre>docker volume create --driver local \\
  --opt type=nfs --opt o=addr=10.0.0.50,rw,nfsvers=4 --opt device=:/exports/app appdata

docker service create --name web --replicas 3 \\
  --mount 'type=volume,source=appdata,target=/data,volume-driver=local,volume-opt=type=nfs,volume-opt=device=:/exports/app,"volume-opt=o=addr=10.0.0.50,rw,nfsvers=4"' \\
  nginx</pre>
The service form defines the volume options, so each node creates the same NFS-backed volume.</li>
<li><b>Volume plugins</b> for cloud or storage arrays (for example plugins for EBS, Azure, Portworx, NetApp): <code>docker plugin install</code>, then <code>--mount volume-driver=PLUGIN</code>. Storage follows the task.</li>
<li><b>Pin the service</b> to the node holding the data with a placement constraint. Simple, but no failover.</li>
<li>Let the application replicate (database replication) and give each replica its own local volume.</li>
</ul>`},
{l:'Advanced', t:'Cleaning up disk space', h:`
<pre>docker system df -v                     # what uses space
docker container prune                  # stopped containers
docker image prune -a --filter until=72h
docker volume prune                     # unused anonymous volumes; -a includes named ones
docker network prune
docker builder prune                    # build cache
docker system prune -a --volumes        # all of the above at once (careful)</pre>
<p><b>On DTR/MSR</b>: deleting a tag or repository in the UI or API only removes references. <b>Garbage collection</b> (System, Garbage collection: run now or on a schedule, with a time limit) deletes the layers nothing references any more. <b>Tag pruning policies</b> per repository delete old tags automatically (for example keep the last 10, or delete tags older than 90 days). Together they keep registry storage from growing forever. For the open-source registry, use the <code>garbage-collect</code> command (Domain 2).</p>`},
{l:'Advanced', t:'Kubernetes: volumes, PersistentVolumes and claims', h:`
<ul>
<li>A plain pod <b>volume</b> (emptyDir, hostPath, configMap, secret) lives at most as long as the pod.</li>
<li>A <b>PersistentVolume (PV)</b> is a piece of storage in the cluster, created by an admin (static) or automatically (dynamic). It has a capacity, <b>access modes</b> (ReadWriteOnce, ReadOnlyMany, ReadWriteMany, ReadWriteOncePod) and a <b>reclaim policy</b> (Retain or Delete).</li>
<li>A <b>PersistentVolumeClaim (PVC)</b> is a user's request: "10 Gi, ReadWriteOnce, storage class fast". Kubernetes <b>binds</b> it to a matching PV, one to one.</li>
<li>The pod mounts the <b>claim</b>, not the PV, so the app does not care what storage is behind it.</li>
</ul>
<pre>apiVersion: v1
kind: PersistentVolume
metadata: {name: pv-nfs-1}
spec:
  capacity: {storage: 10Gi}
  accessModes: [ReadWriteMany]
  persistentVolumeReclaimPolicy: Retain
  nfs: {server: 10.0.0.50, path: /exports/pv1}
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: data}
spec:
  accessModes: [ReadWriteMany]
  resources: {requests: {storage: 5Gi}}
  storageClassName: ""          # empty = bind to a static PV
---
apiVersion: v1
kind: Pod
metadata: {name: app}
spec:
  containers:
  - name: app
    image: nginx
    volumeMounts: [{name: d, mountPath: /usr/share/nginx/html}]
  volumes:
  - name: d
    persistentVolumeClaim: {claimName: data}</pre>`},
{l:'Advanced', t:'Kubernetes: StorageClass and CSI drivers', h:`
<div class="arch"><span>Pod</span><em>uses</em><span>PVC</span><em>names</em><span>StorageClass</span><em>calls</em><span>CSI driver</span><em>creates</em><span>PV + real disk</span></div>
<ul>
<li><b>CSI (Container Storage Interface)</b> is a standard API between orchestrators and storage systems. A vendor writes one CSI driver (for EBS, Azure Disk, Ceph, NetApp, vSphere...) and it works with any orchestrator that speaks CSI. It runs in the cluster as controller and node plugins.</li>
<li>A <b>StorageClass</b> describes a kind of storage: which <b>provisioner</b> (CSI driver) to call, with which <b>parameters</b> (disk type, IOPS, filesystem), the reclaim policy and the binding mode. One class can be the <b>default</b>.</li>
<li><b>Dynamic provisioning</b>: when a PVC names a StorageClass and no PV matches, the class's CSI driver creates a new volume and a PV for it, and binds the claim. Deleting the PVC deletes the disk if the reclaim policy is Delete.</li>
<li><code>volumeBindingMode: WaitForFirstConsumer</code> delays creation until a pod is scheduled, so the disk is created in the right zone.</li>
</ul>
<pre>apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata: {name: fast}
provisioner: ebs.csi.aws.com
parameters: {type: gp3}
reclaimPolicy: Delete
volumeBindingMode: WaitForFirstConsumer
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: db-data}
spec:
  storageClassName: fast
  accessModes: [ReadWriteOnce]
  resources: {requests: {storage: 20Gi}}</pre>`}
],
scen:[
{t:'Database lost after an upgrade', s:'A team ran PostgreSQL without a volume. They removed the container to upgrade the image, and the data vanished.', d:'Data in the writable layer dies with the container. Use a named volume (<code>-v pgdata:/var/lib/postgresql/data</code>); upgrading is then: stop, remove, run the new image with the same volume. Back up the volume regularly.'},
{t:'Shared uploads for a web farm', s:'A swarm service with 6 replicas stores user uploads; users see different files depending on which task serves them.', d:'Each node has its own local volume. Use NFS-backed volumes (local driver with NFS options in the service mount), a volume plugin with shared storage, or better, store uploads in object storage (S3) from the app.'},
{t:'Registry for three DTR replicas', s:'You are installing DTR with 3 replicas on AWS.', d:'Use S3 (object storage) for image storage, so all replicas share it without NFS, and it scales and stays durable. Back up DTR metadata separately.'},
{t:'Old CentOS 7 hosts', s:'Legacy CentOS 7 servers still run devicemapper in loop-lvm mode and are slow and fragile.', d:'Loop-lvm is for testing only. Reconfigure to direct-lvm on a dedicated disk, or better, move to overlay2 on xfs with ftype=1 (save images first; changing the driver hides existing ones).'},
{t:'Kubernetes app needs a disk', s:'A developer wants 20 Gi of fast storage for a database pod and does not know the storage system.', d:'Admins define a StorageClass backed by a CSI driver. The developer creates a PVC naming that class, and mounts the claim in the pod. The CSI driver provisions the disk and the PV automatically.'}
],
labs:[
{t:'Volumes versus the writable layer', g:'15 minutes.', s:`
<ol class="steps">
<li><pre>docker run --name t1 alpine sh -c 'echo hello &gt; /data.txt'
docker rm t1                       # the file is gone with it
docker run --rm -v demo:/data alpine sh -c 'echo hello &gt; /data/file.txt'
docker run --rm -v demo:/data alpine cat /data/file.txt   # survives
docker volume inspect demo</pre></li>
<li>Pre-population: <pre>docker run --rm -v webroot:/usr/share/nginx/html nginx ls /usr/share/nginx/html   # files copied in
mkdir -p empty &amp;&amp; docker run --rm -v "$(pwd)"/empty:/usr/share/nginx/html nginx ls /usr/share/nginx/html   # hidden</pre></li>
<li>Try <code>--mount type=bind,source=/does/not/exist,target=/x</code> and compare with <code>-v /does/not/exist:/x</code>.</li>
</ol>`},
{t:'Look inside /var/lib/docker', g:'Linux host (on Docker Desktop, use a privileged helper container). 15 minutes.', s:`
<ol class="steps">
<li><pre>docker run -d --name w nginx
docker exec w sh -c 'echo changed &gt; /usr/share/nginx/html/index.html'
docker inspect -f '{{.GraphDriver.Data.UpperDir}}' w
sudo ls -R $(docker inspect -f '{{.GraphDriver.Data.UpperDir}}' w)</pre> Only the changed file is in the upper layer.</li>
<li><code>docker ps -s</code> and <code>docker system df -v</code>.</li>
</ol>`},
{t:'Back up and restore a volume', g:'10 minutes.', s:`
<ol class="steps">
<li><pre>docker run -d --name db -v pgdata:/var/lib/postgresql/data -e POSTGRES_PASSWORD=example postgres:16
docker stop db
docker run --rm -v pgdata:/src -v "$(pwd)":/backup alpine tar czf /backup/pgdata.tgz -C /src .
docker volume create pgdata-restore
docker run --rm -v pgdata-restore:/dst -v "$(pwd)":/backup alpine tar xzf /backup/pgdata.tgz -C /dst</pre></li>
</ol>`},
{t:'Kubernetes PVC with the default StorageClass', g:'Docker Desktop Kubernetes, kind or minikube all include a default class. 15 minutes.', s:`
<ol class="steps">
<li><pre>kubectl get storageclass          # note the (default) one and its provisioner</pre></li>
<li>Create a PVC of 1Gi with no storageClassName (so the default is used) and a pod that mounts it. <pre>kubectl get pvc,pv</pre> A PV appeared automatically: dynamic provisioning.</li>
<li>Write a file, delete the pod, recreate it, and check the file is still there. Delete the PVC and watch the PV go (reclaim policy Delete).</li>
</ol>`}
],
traps:[
'overlay2 is the recommended driver on modern Linux; devicemapper loop-lvm is never for production.',
'direct-lvm needs a dedicated block device; loop-lvm uses sparse files.',
'For registry/DTR image storage, object storage is preferred when available.',
'Local volumes are per node: a swarm service volume is not shared across nodes.',
'An empty named volume is pre-filled from the image; a bind mount hides the image files.',
'With -v a missing bind-mount source directory is created; with --mount it is an error.',
'docker volume prune removes only unused anonymous volumes unless you add -a (Engine 23+).',
'Removing a container does not remove its named volumes; docker rm -v removes anonymous ones.',
'Deleting tags in DTR does not free space until garbage collection runs.',
'Pods mount PVCs, not PVs. A StorageClass names the provisioner (often a CSI driver).',
'Reclaim policy Retain keeps the data after the claim is deleted; Delete removes it.'
],
qs:[
{q:'Which storage driver is recommended for Docker on current Ubuntu, Debian, RHEL and CentOS?', o:['devicemapper','overlay2','aufs','vfs'], a:1, e:'overlay2 on ext4 or xfs with ftype=1.'},
{q:'Which devicemapper mode is suitable for production?', o:['loop-lvm','direct-lvm','vfs-lvm','thin-loop'], a:1, e:'loop-lvm uses sparse loopback files and performs poorly; it is for testing.'},
{q:'Which daemon.json option lets Docker create a direct-lvm thin pool on a block device for you?', o:['dm.directlvm_device=/dev/xvdf','dm.loopdatasize=100G','storage-device=/dev/xvdf','dm.basesize=/dev/xvdf'], a:0, e:'Used with storage-driver devicemapper; other dm.thinp_* options size the pool.'},
{q:'Which storage type is preferred for DTR image storage when available?', o:['Object storage (for example S3)','Local block storage on one replica','tmpfs','The storage driver of each node'], a:0, e:'Shared by all replicas over HTTP, scalable and durable.'},
{q:'Which statement about block storage compared with object storage is true?', o:['Block storage is accessed through an HTTP API','Block storage gives lower latency and suits databases; object storage scales cheaply and suits large unstructured data such as images and backups','Object storage is always faster','Block storage can be mounted read-write by many hosts by default'], a:1, e:'Block = raw disks; object = HTTP objects with metadata.'},
{q:'With overlay2, where are image layer files stored by default?', o:['/var/lib/docker/overlay2','/var/lib/docker/volumes','/etc/docker/layers','/var/run/docker/images'], a:0, e:'Each layer has a diff folder under /var/lib/docker/overlay2/ID.'},
{q:'Where is the data of a named volume "app" stored by the local driver?', o:['/var/lib/docker/volumes/app/_data','/var/lib/docker/overlay2/app','/mnt/docker/app','Inside the container\'s writable layer'], a:0, e:'docker volume inspect shows the Mountpoint.'},
{q:'You remove a container that used the named volume "pgdata". What happens to pgdata?', o:['It is deleted','It remains until you delete it','It is moved to an anonymous volume','It is archived automatically'], a:1, e:'Named volumes are never removed automatically.'},
{q:'Which mount type keeps data only in host memory?', o:['volume','bind','tmpfs','npipe'], a:2, e:'tmpfs mounts are Linux-only and vanish when the container stops.'},
{q:'You mount an empty named volume at /usr/share/nginx/html in an nginx container. What is in the folder?', o:['Nothing','The files from the image, copied into the volume','A symbolic link to the image','An error is raised'], a:1, e:'Empty volumes are pre-populated; bind mounts would hide the image content instead.'},
{q:'A swarm service with 3 replicas on 3 nodes uses <code>--mount type=volume,src=data,dst=/data</code> with the local driver. What happens?', o:['All tasks share one volume','Each node creates its own separate "data" volume','The service fails','Data is replicated between nodes'], a:1, e:'Local volumes are per node. Use NFS options, a volume plugin, or constraints.'},
{q:'Which approaches make data available to a service whose tasks may run on different nodes? (Choose two.)', o:['A volume plugin backed by shared or network storage','The local driver with NFS options','An anonymous volume','A tmpfs mount'], a:[0,1], e:'Both give every node access to the same storage.'},
{q:'Tags were deleted in DTR but storage usage did not drop. What else is needed?', o:['Run garbage collection','Restart DTR','Run docker image prune on clients','Re-enable scanning'], a:0, e:'Garbage collection deletes layers that are no longer referenced.'},
{q:'Which command removes stopped containers, unused networks, all unused images, build cache and unused volumes?', o:['docker system prune -a --volumes','docker image prune -a','docker volume prune','docker system df'], a:0, e:'Without --volumes, volumes are kept.'},
{q:'In Kubernetes, what does a pod reference to get persistent storage?', o:['A PersistentVolumeClaim','A PersistentVolume directly, always','A StorageClass','A CSI driver'], a:0, e:'The claim binds to a PV; the pod mounts the claim.'},
{q:'What does a StorageClass do?', o:['Describes a kind of storage and which provisioner (often a CSI driver) creates volumes for it, enabling dynamic provisioning','Stores data for pods','Binds pods to nodes','Encrypts PersistentVolumes'], a:0, e:'PVCs name a class; the provisioner creates a PV on demand.'},
{q:'What is CSI?', o:['A standard interface that lets storage vendors write one driver for container orchestrators','A Docker logging driver','A Kubernetes network plugin','A registry storage back end'], a:0, e:'Container Storage Interface; StorageClass provisioners are usually CSI drivers.'}
],
ch:[
{t:'Run MySQL with its data in a named volume, then upgrade to a newer image keeping the data.', s:`<pre>docker run -d --name mysql -v mysqldata:/var/lib/mysql -e MYSQL_ROOT_PASSWORD=example mysql:8.0
docker stop mysql &amp;&amp; docker rm mysql
docker run -d --name mysql -v mysqldata:/var/lib/mysql -e MYSQL_ROOT_PASSWORD=example mysql:8.4</pre>`},
{t:'Run nginx with your ./site folder mounted read-only, using the --mount syntax.', s:`<pre>docker run -d --name site -p 8080:80 \\
  --mount type=bind,source="$(pwd)"/site,target=/usr/share/nginx/html,readonly nginx</pre>`},
{t:'Create a swarm service with 3 replicas that all share an NFS export 10.0.0.50:/exports/shared mounted at /data.', s:`<pre>docker service create --name shared --replicas 3 \\
  --mount 'type=volume,source=nfs-shared,target=/data,volume-driver=local,volume-opt=type=nfs,volume-opt=device=:/exports/shared,"volume-opt=o=addr=10.0.0.50,rw"' \\
  alpine sleep 1d</pre>`},
{t:'Find which files a running container named "app" has changed compared with its image.', s:`<pre>docker diff app          # A = added, C = changed, D = deleted
docker inspect -f '{{.GraphDriver.Data.UpperDir}}' app</pre>`},
{t:'Write a PVC asking for 5 Gi of ReadWriteOnce storage from the StorageClass "fast" and mount it in a pod at /var/lib/data.', s:`<pre>apiVersion: v1
kind: PersistentVolumeClaim
metadata: {name: data}
spec:
  storageClassName: fast
  accessModes: [ReadWriteOnce]
  resources: {requests: {storage: 5Gi}}
---
apiVersion: v1
kind: Pod
metadata: {name: worker}
spec:
  containers:
  - name: worker
    image: busybox
    command: ["sleep", "86400"]
    volumeMounts: [{name: data, mountPath: /var/lib/data}]
  volumes:
  - name: data
    persistentVolumeClaim: {claimName: data}</pre>`}
]
});
