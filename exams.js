const EXAMS = [
  {
    name: 'Mock test 1',
    domainQuestions: {
      'cluster-setup': [5, 10, 12],
      'cluster-hardening': [8, 13],
      'system-hardening': [1, 4],
      'microservice-vulnerabilities': [2, 9],
      'supply-chain': [3, 7, 15],
      'runtime-security': [6, 11, 14],
    },
    questions: [
      {
        n: 1,
        topics: ['AppArmor', 'Pod hardening', 'ServiceAccount', 'RBAC'],
        weight: '3/100',
        task: 'A pod has been created in the omni namespace, but it has a few issues that need to be addressed.\n\nThe pod has been created with more permissions than it needs.\nIt allows read access to the /usr/share/nginx/html/internal directory, making the Internal Site publicly accessible.\nTo verify this, click the Site button (above the terminal) and add /internal/ to the end of the URL.\n\nUse the below recommendations to resolve this.\n\nUse the AppArmor profile created at /etc/apparmor.d/frontend to restrict access to the internal site.\nThe omni namespace has several service accounts. Apply the principle of least privilege and use the service account with the minimum privileges (excluding the default service account).\nOnce the pod is recreated with the correct service account, delete the other unused service accounts in the omni namespace (excluding the default service account).\nDo not create a new service account or use the default service account.',
        solution:
          'References:\n\nAppArmor official documentation\nOn the controlplane node, load the AppArmor profile:\n\nroot@controlplane:~# apparmor_parser -q /etc/apparmor.d/frontend\n\nThe profile name used by this file is restricted-frontend (open the /etc/apparmor.d/frontend file to check).\n\nTo verify that the profile was successfully loaded, use the aa-status command:\n\nroot@controlplane:~# aa-status | grep restricted-frontend\n   restricted-frontend\n\nThe pod should only use the service account called frontend-default as it has the least privileges of all the service accounts in the omni namespace (excluding default)\nThe other service accounts, fe and frontend have additional permissions (check the roles and rolebindings associated with these accounts)\n\nUse the below YAML file to re-create the frontend-site pod after deleting the original frontend-site pod:\n\napiVersion: v1\nkind: Pod\nmetadata:\n  labels:\n    run: nginx\n  name: frontend-site\n  namespace: omni\nspec:\n  securityContext:\n    appArmorProfile:\n      type: Localhost\n      localhostProfile: restricted-frontend\n  serviceAccountName: frontend-default #Use the service account with least privileges\n  containers:\n  - image: nginx:alpine\n    name: nginx\n    volumeMounts:\n    - mountPath: /usr/share/nginx/html\n      name: test-volume\n  volumes:\n  - name: test-volume\n    hostPath:\n       path: /data/pages\n       type: Directory\n\nAlternatively, you can also use the edit command to edit the running pod definition:\n\nkubectl edit pod frontend-site -n omni\n\nThen delete the frontend-site pod and apply the file saved in the /tmp folder after editing like the one shown here:\n\nA copy of your changes has been stored to "/tmp/kubectl-edit-3250548530.yaml"\n\nNext, Delete the unused service accounts in the \'omni\' namespace.\n\ncontrolplane$ kubectl -n omni delete sa frontend\ncontrolplane$ kubectl -n omni delete sa fe',
        checks:
          'Is the correct service account used?\n\nAre obsolete service accounts deleted?\n\nIs the internal-site restricted?\n\nIs the recreated pod running with the least-privileged service account?',
        guide: {
          title: 'AppArmor',
          url: 'https://kubernetes.io/docs/tutorials/security/apparmor/',
          keywords: 'AppArmor; appArmorProfile; Localhost',
          cli: 'aa-status\napparmor_parser --help\nman apparmor_parser\nkubectl explain pod.spec.securityContext.appArmorProfile',
          tip: 'Tên profile trong file khác tên file. Load trên node chạy Pod, kiểm tra enforce và /proc/1/attr/current. Nếu sửa SA, kiểm tra RBAC rồi recreate; không xóa SA đang được workload khác dùng.',
          memorize:
            'apparmor_parser -r FILE; aa-enforce FILE; type: Localhost; localhostProfile là tên profile.',
          status: 'Được phép',
          extra: [],
          topic: 'aa',
          specific:
            'Đáp án xác nhận Pod frontend-site, SA frontend-default; xóa fe và frontend sau khi verify. Profile restricted-frontend.',
        },
      },
      {
        n: 2,
        topics: ['Kubernetes Secrets', 'Secret Volume'],
        weight: '3/100',
        task: 'A pod has been created in the orion namespace. It uses secrets as environment variables. Extract the decoded secret for the CONNECTOR_PASSWORD and place it under /root/CKS/secrets/CONNECTOR_PASSWORD.\n\nYou are not yet done; instead of using secrets as an environment variable, mount the secret as a read-only volume at the path /mnt/connector/password, which the application can then use.',
        solution:
          "First find the pod running in the orion namespace:\n\nkubectl get pods -n orion\n\nYou should see the pod name as app-xyz. Now get the pod definition:\n\nkubectl get pod app-xyz -o yaml -n orion\n\nIn the output, check the envFrom -> secretRef section under spec.containers and you should see a-safe-secret as the secret name.\n\nExtract the secret from the running pod:\n\nkubectl -n orion exec app-xyz -- printenv CONNECTOR_PASSWORD > /root/CKS/secrets/CONNECTOR_PASSWORD \n\nAlternatively, to extract the secret value from the secret name, run:\n\nkubectl -n orion get secrets a-safe-secret -o jsonpath='{.data.CONNECTOR_PASSWORD}' | base64 --decode >/root/CKS/secrets/CONNECTOR_PASSWORD \n\nOne way that is more secure to distribute secrets is to mount it as a read-only volume.\n\nUse the following YAML file to recreate the POD with secret mounted as a volume:\n\napiVersion: v1\nkind: Pod\nmetadata:\n  name: app-xyz\n  namespace: orion\n  labels:\n    name: app-xyz\nspec:\n  containers:\n    - name: app-xyz\n      image: nginx:alpine\n      ports:\n        - containerPort: 3306\n      volumeMounts:\n        - name: secret-volume\n          mountPath: /mnt/connector/password\n          readOnly: true\n  volumes:\n    - name: secret-volume\n      secret:\n        secretName: a-safe-secret",
        checks:
          'Is the pod secured?\n\nIs the secret mounted as read-only?\n\nIs the existing secret extracted to file?',
        guide: {
          title: 'Secret volume',
          url: 'https://kubernetes.io/docs/concepts/configuration/secret/',
          keywords: 'Secret as files; envFrom; secretKeyRef',
          cli: 'kubectl explain pod.spec.volumes.secret\nkubectl explain pod.spec.containers.volumeMounts\nkubectl get secret --help\nbase64 --help',
          tip: 'Q1-2: a-safe-secret, key CONNECTOR_PASSWORD, Pod app-xyz. Bỏ envFrom.secretRef; mkdir -p thư mục đích; umask 077 trước khi decode. Không in mật khẩu.',
          memorize:
            'kubectl get secret NAME -o jsonpath=... | base64 -d; secretName; readOnly: true.',
          status: 'Được phép',
          extra: [],
          topic: 'secret',
        },
      },
      {
        n: 3,
        topics: ['Dockerfile hardening', 'Static Analysis', 'Supply Chain Security'],
        weight: '8/100',
        task: 'The Release Engineering Team has shared some YAML manifests and Dockerfiles with you for review. These files are located under /opt/course/.\n\nAs a container security expert, your task is to perform a manual static analysis and identify possible security issues related to unwanted credential exposure. Note that running processes as root is not a concern in this task.\n\nRecord the filenames containing issues in /opt/course/security-issues.txt.\n\nNote: Assume that all referenced files, folders, secrets, and volume mounts are present in the Dockerfiles and YAML manifests. You can ignore any syntax or logic errors.',
        solution:
          "File q3_file1.Dockerfile copies a file secret-token over (COPY secret-token .), uses it (RUN /etc/register.sh ./secret-token) and deletes it afterwards (RUN rm ./secret-token). But because of\nthe way Docker works, every RUN, COPY and ADD command creates a new layer and every layer is persistet in the image.\nThis means that even if the file secret-token get's deleted, it's still included with the image.\n\nFile q3_file2.yaml contains plain text password under env section value: P@sSw0rd. Its secure practice to utilize k8s's secrets to store passwords.\n\necho -e \"q3_file1.Dockerfile\\nq3_file2.yaml\" > /opt/course/security-issues.txt",
        checks:
          'Are the filenames containing issues written in /opt/course/security-issues.txt?',
        guide: {
          title: 'Dockerfile hardening',
          url: 'https://docs.docker.com/reference/dockerfile/',
          keywords:
            'Dockerfile USER; apk version constraint; distroless exec form; build secrets',
          cli: 'man docker-build\ndocker build --help\napk add --help  # nếu apk có sẵn',
          tip: "Quote version constraint: apk add 'nginx>=1.18.0' (dấu > có thể redirect). Giữ số dòng theo đề. COPY secret rồi rm vẫn lộ trong layer. Distroless không có shell; binary cần executable và tương thích thư viện.",
          memorize:
            'FROM, RUN, COPY, USER, ENTRYPOINT exec form; ARG/ENV không dùng cho secrets.',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [],
          topic: 'dockerfile',
        },
      },
      {
        n: 4,
        topics: ['Seccomp', 'Pod hardening'],
        weight: '4/100',
        task: "Create a new pod named audit-nginx in the default namespace using the nginx:alpine image. Secure the syscalls that this pod can use by using the audit.json seccomp profile in the pod's security context.\n\nThe audit.json file is provided at the /root/CKS directory. Move it into the profiles directory inside the default seccomp directory before creating the pod.",
        solution:
          'Copy the audit.json seccomp profile to /var/lib/kubelet/seccomp/profiles on the controlplane node:\n\ncontrolplane$ mv /root/CKS/audit.json /var/lib/kubelet/seccomp/profiles\n\nNext, create the pod using the below YAML File\n\napiVersion: v1\nkind: Pod\nmetadata:\n  labels:\n    run: nginx\n  name: audit-nginx\nspec:\n  securityContext:\n    seccompProfile:\n      type: Localhost\n      localhostProfile: profiles/audit.json\n  containers:\n  - image: nginx:alpine\n    name: nginx',
        checks:
          'Does audit-nginx use the right image?\n\nIs the pod running?\n\nDoes the pod use the correct seccomp profile?',
        guide: {
          title: 'Seccomp',
          url: 'https://kubernetes.io/docs/tutorials/security/seccomp/',
          keywords:
            'Restrict syscalls Seccomp; localhostProfile; SCMP_ACT_ERRNO',
          cli: 'kubectl explain pod.spec.securityContext.seccompProfile\nls /var/lib/kubelet/seccomp/profiles\njq . /root/CKS/audit.json',
          tip: 'mkdir -p profiles trước khi mv. Profile phải tồn tại trên node chạy Pod. SCMP_ACT_LOG chỉ log, không chặn. Với custom profile defaultAction ALLOW + ERRNO theo đúng đề.',
          memorize:
            '/var/lib/kubelet/seccomp; Localhost; profiles/audit.json (relative path).',
          status: 'Được phép',
          extra: [],
          topic: 'seccomp',
        },
      },
      {
        n: 5,
        topics: ['CIS / kube-bench', 'Kubelet hardening', 'etcd', 'Controller Manager', 'Scheduler'],
        weight: '5/100',
        task: 'We have identified a few issues with our kubernetes setup and need your help in fixing them.\n\nFix the following issues on kubelet:\n\nKubelet service file permission issues\nKubelet config.yaml permission issues\nFix the following issues on etcd:\n\nIncorrect ownership of the etcd directory\nFix the following issues on the controlplane node:\n\nIncorrect value of the profiling argument for:\nkube-controller-manager\nkube-scheduler\nKube-bench is installed, and its config files are available under /opt/kube-bench. Use the cis-1.10 benchmark with the current Kubernetes version.\n\nNote: Only fix issues that have the status FAIL, except issue number 1.2.5. Also, ignore the issues with policies.\n\nIf the etcd user or group does not exist on the node, create them before changing the ownership.',
        solution:
          'The fixes will be mentioned when you run kube-bench and generate a report.\n\nFor kubelet issues, run:\nkube-bench --benchmark cis-1.10 --config-dir /opt/kube-bench/cfg run --targets node\n\nUpdate the kubelet service file /usr/lib/systemd/system/kubelet.service and kubelet config YAML /var/lib/kubelet/config.yaml with the correct permissions:\n\nchmod 600 /usr/lib/systemd/system/kubelet.service\nchmod 600 /var/lib/kubelet/config.yaml\n\nFor controlplane and etcd issues, run:\nkube-bench --benchmark cis-1.10 --config-dir /opt/kube-bench/cfg run --targets master\n\nFor controlplane fix, update the Controller Manager and Scheduler static pod definition file to make sure that the --profiling=false parameter is set. For this use the vi editor to edit both files:\n\nvi /etc/kubernetes/manifests/kube-controller-manager.yaml\nvi /etc/kubernetes/manifests/kube-scheduler.yaml\n\nand under the spec.containers.command section, add another parameter --profiling=false. Save and exit the files.\n\nTo fix the etcd issue, change the file ownership:\n\nsudo chown -R etcd:etcd /var/lib/etcd\n\nIf the user and group are not present, add them:\n\nsudo groupadd --system etcd\nsudo useradd -s /sbin/nologin --system -g etcd etcd',
        checks:
          'Are the node, controller manager and scheduler running after the profiling fix?\n\nAre the issues fixed for the controller and scheduler on the controlplane node?\n\nIs the issue pertaining to the etcd data directory fixed?\n\nIs the kubelet service file issue fixed?\n\nIs the kubelet config file issue fixed?',
        guide: {
          title: 'CIS / kube-bench',
          url: 'https://github.com/aquasecurity/kube-bench',
          keywords:
            'kube-bench targets master node; benchmark; remediation',
          cli: 'kube-bench --help\nkube-bench run --help\nsystemctl cat kubelet\nstat -c "%a %U:%G %n" /var/lib/etcd\n grep -- --data-dir /etc/kubernetes/manifests/etcd.yaml',
          tip: 'Đọc remediation thực tế, chỉ sửa FAIL theo đề. Xác định đúng service file và data-dir. Không chmod/chown bừa tất cả thư mục có chữ etcd, nhất là PKI. Nếu yêu cầu recursive: thư mục 700, file 600, đúng data-dir; kiểm tra etcd healthy.',
          memorize:
            'chmod 600 kubelet files; etcd:etcd; data-dir 700; --profiling=false.',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [
            ['etcd docs', 'https://etcd.io/docs/', 'Được phép'],
            [
              'Kubelet flags',
              'https://kubernetes.io/docs/reference/command-line-tools-reference/kubelet/',
              'Được phép',
            ],
          ],
          topic: 'cis',
          specific:
            'Solution được khôi phục từ file nguồn đề 1 trước đó. Lab dùng /usr/lib/systemd/system/kubelet.service, /var/lib/kubelet/config.yaml; đáp án yêu cầu chown -R etcd:etcd /var/lib/etcd. Bỏ 1.2.5 và policies.',
        },
      },
      {
        n: 6,
        topics: ['Falco'],
        weight: '14/100',
        task: 'There is suspicious activity in the cluster involving one of the pods running the httpd:2.4-alpine image.\n\nFalco generates frequent alerts that start with: File below a known binary directory opened for writing.\n\nIdentify the rule causing this alert and update it as per the below requirements:\n\nSet the rule priority to CRITICAL (Note: Falco will format this as "Critical" in log output)\n\nThe rule output must be:\nFile below a known binary directory opened for writing (user_id=%user.uid file_updated=%fd.name command=%proc.cmdline)\n\nConfigure alerts to be logged to: /opt/security_incidents/alerts.log.\n\nDo not update the default rules file directly. Instead, use the falco_rules.local.yaml file to override.\n\nExpected log format:\n\n<timestamp>: Critical File below a known binary directory opened for writing (user_id=0 file_updated=/bin/sleep command=tar -xmf - -C /bin)\n\nNote: After updating the alert rule, it may take up to a minute for the alerts to appear in the new log location.',
        solution:
          "Enable file_output in /etc/falco/falco.yaml on the controlplane node:\n\nfile_output:\n  enabled: true\n  keep_alive: false\n  filename: /opt/security_incidents/alerts.log\n\nNext, add the updated rule under the /etc/falco/falco_rules.local.yaml and hot reload the Falco service:\n\n- rule: Write below binary dir\n  desc: an attempt to write to any file below a set of binary directories\n  condition: >\n    bin_dir and evt.dir = < and open_write\n    and not package_mgmt_procs\n    and not exe_running_docker_save\n    and not python_running_get_pip\n    and not python_running_ms_oms\n    and not user_known_write_below_binary_dir_activities\n  output: >\n    File below a known binary directory opened for writing (user_id=%user.uid file_updated=%fd.name command=%proc.cmdline)\n  priority: CRITICAL\n  tags: [filesystem, mitre_persistence]\n\nTo perform hot-reload falco use 'kill -1 /SIGHUP':\n\nkill -1 $(cat /var/run/falco.pid)\n\nAlternatively, you can also restart the falco service by running:\n\nsystemctl restart falco",
        checks: 'Is the task completed?',
        guide: {
          title: 'Falco',
          url: 'https://falco.org/docs/rules/supported-fields/',
          keywords:
            'Terminal shell in container; Write below binary dir; evt.time.s; user.uid; container.image.repository',
          cli: 'falco --help\nfalco --list=syscall | grep -E "evt.time|user.uid|container.id|proc.name"\n grep -n -A 20 "rule: Terminal shell in container" /etc/falco/falco_rules.yaml\nsystemctl list-units --type=service | grep falco',
          tip: 'Local rules load sau default. Giữ condition gốc; dùng override nếu phiên bản hỗ trợ hoặc copy rule. Falco tự thêm timestamp và priority. Kiểm tra JSON output, thư mục log và service thực tế.',
          memorize:
            '/etc/falco/falco_rules.local.yaml; priority; output; %evt.time.s; restart Falco.',
          status: 'Được phép',
          extra: [
            [
              'Override rules',
              'https://falco.org/docs/concepts/rules/overriding/',
              'Được phép',
            ],
            [
              'Falco configuration',
              'https://falco.org/docs/reference/daemon/config-options/',
              'Được phép',
            ],
          ],
          topic: 'falco',
        },
      },
      {
        n: 7,
        topics: ['SBOM / SPDX', 'Supply Chain Security'],
        weight: '12/100',
        task: "A deployment named fruits in the namespace salad has three containers:\n\napple\nbanana, and\nkiwi\nOne of these containers has the package curl installed. Identify which container has that package from the running containers, and create an SBOM SPDX for the container's image.\n\nUse the tarball archive of that particular image stored under /root/ImageTarballs directory for generating the SPDX JSON. The archives have names matching their images.\n\nSave the output in ~/bugged-fruit.spdx. Save the container name in ~/bugged-container.txt.\n\nNote: bom as well as all its required dependencies have already been installed.",
        solution:
          'First check the deployment running in the salad namespace:\n\nkubectl get deployments -n salad\n\nThen, run the following commands in succession to fetch the container name in the text file:\n\nkubectl exec -n salad fruits-<string> -c apple -- apk info | grep curl && echo apple > ~/bugged-container.txt\n\nReplace with the actual random string in your pod name.\n\nDo the same for kiwi and banana as well.\n\nDetermine the image name used in that container by describing the pod and checking the Containers section in the output:\n\nk describe pod fruits-54665c68db-mcwg9 -n salad\n\nYour pod name could be different.\n\nOnce you have determined the image name, navigate to the /root/ImageTarballs/ directory and identify the tarball of that image by its name.\n\nThen run the following command to generate the SPDX JSON:\n\nbom generate --image-archive /root/ImageTarballs/<image_name>.tar --format json --output ~/bugged-fruit.spdx\n\nReplace the <image_name> with the actual name of the tar file.',
        checks:
          'Is the SPDX JSON SBOM for the image with curl installed stored at ~/bugged-fruit.spdx?\n\nIs the container name stored in ~/bugged-container.txt?',
        guide: {
          title: 'SBOM / BOM',
          url: 'https://kubernetes-sigs.github.io/bom/cli-reference/',
          keywords: 'bom generate image-archive format output',
          cli: 'bom generate --help | grep -E "archive|format|output"\nkubectl get pods -n salad\nkubectl exec -n salad POD -c apple -- apk info -e curl',
          tip: 'Dùng apk info -e curl để không nhầm libcurl. Xác định image từ Pod, không lấy tên container làm tên archive. Kiểm tra jq .spdxVersion.',
          memorize:
            'bom generate --image-archive FILE --format json --output FILE; -c container.',
          status: 'Được phép',
          extra: [],
          topic: 'bom',
        },
      },
      {
        n: 8,
        topics: ['ServiceAccount token', 'ServiceAccount', 'Projected Volume'],
        weight: '5/100',
        task: "Create a service account named bot-sa in the namespace automated. Make sure that this service account does not get automatically mounted to workloads.\n\nA workload named sweeper is also in the automated namespace. Set the deployment's service account to the newly created service account, and mount the service account token as a projected volume. Do not change any other fields in the deployment.",
        solution:
          'Create the ServiceAccount bot-sa without auto-mount:\n\napiVersion: v1\nkind: ServiceAccount\nmetadata:\n  name: bot-sa\n  namespace: automated\nautomountServiceAccountToken: false\n\nThen, update the existing sweeper deployment in the automated namespace to:\n\nUse the new bot-sa service account\nManually mount the service account token via a projected volume\nRecreate the deployment or edit it with the following definition:\n\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: sweeper\n  namespace: automated\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: sweeper\n  template:\n    metadata:\n      labels:\n        app: sweeper\n    spec:\n      serviceAccountName: bot-sa    # Added\n      automountServiceAccountToken: false  # Prevent auto-mount\n      containers:\n        - name: sweeper\n          image: busybox:1.36\n          command: ["sleep", "3600"]\n          volumeMounts:    # Section added\n            - name: sa-token\n              mountPath: /var/run/secrets/tokens\n              readOnly: true\n      volumes:   # Section added\n        - name: sa-token\n          projected:\n            sources:\n              - serviceAccountToken:\n                  path: bot-token\n                  expirationSeconds: 3600\n                  audience: default\n\nThe token is now manually mounted as a projected volume at /var/run/secrets/tokens/bot-token.',
        checks:
          "Has the service account bot-sa been created without auto-mount?\n\nHas the bot-sa service account been set as the deployment's service account?\n\nHas the bot-sa service account token been mounted to the deployment as a projected volume?\n\nNo default auto-mount on the Pod ?",
        guide: {
          title: 'ServiceAccount / Projected volume',
          url: 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/',
          keywords:
            'automountServiceAccountToken; serviceAccountToken projected volume',
          cli: 'kubectl explain pod.spec.automountServiceAccountToken\nkubectl explain pod.spec.volumes.projected.sources.serviceAccountToken\nkubectl create sa --help',
          tip: 'Pod-level automount ghi đè SA. Khi recreate từ live YAML, bỏ token volume tự sinh nếu không muốn mount. Nếu đề yêu cầu projected token thì khai báo thủ công; audience phải phù hợp bên nhận.',
          memorize:
            'automountServiceAccountToken: false; serviceAccountName; projected.sources.serviceAccountToken.path.',
          status: 'Được phép',
          extra: [
            [
              'Projected volumes',
              'https://kubernetes.io/docs/concepts/storage/projected-volumes/',
              'Được phép',
            ],
          ],
          topic: 'sa',
        },
      },
      {
        n: 9,
        topics: ['Pod Security Standards', 'Pod hardening', 'Seccomp'],
        weight: '5/100',
        task: 'A deployment named web-server is running in the restricted namespace.\n\nIdentify the reason why the deployment is not in a running state; fix the issue so that it can be in a running state.\n\nDo not change the namespace labels or container image.',
        solution:
          'First check the status of the web-server deployment:\n\nkubectl get deployments.apps -n restricted \n\nYou should see the READY column showing 0/1 which means the pod is not running.\n\nThen run the following command:\n\nkubectl describe deployments.apps web-server -n restricted \n\nIn the output, check the Conditions section:\n\nConditions:\n  Type             Status  Reason\n  ----             ------  ------\n  Progressing      True    NewReplicaSetCreated\n  Available        False   MinimumReplicasUnavailable\n  ReplicaFailure   True    FailedCreate\n\nThis shows that the replica creation failed. Lets find out the reason why:\n\nkubectl describe replicaset -n restricted\n\nThe Events section will provide the exact error cause:\n\n  Warning  FailedCreate  25s (x6 over 105s)  replicaset-controller  (combined from similar events): Error creating: pods "web-server-7d8b84ccc8-9ppsm" is forbidden: violates PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "nginx" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "nginx" must set securityContext.capabilities.drop=["ALL"]), runAsNonRoot != true (pod or container "nginx" must set securityContext.runAsNonRoot=true), runAsUser=0 (container "nginx" must not set runAsUser=0), seccompProfile (pod or container "nginx" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")\n\nThis confirms the pod was blocked by Pod Security Admission (PSA) because it doesn\'t meet the restricted security policy.\nNow, check that the namespace is labeled to enforce the restricted policy:\n\nkubectl get namespace restricted --show-labels\n\nYou should see this label present: pod-security.kubernetes.io/enforce=restricted which means kubernetes is actively enforcing restricted-level pod Security in this namespace.\n\nAccording to the Events section of the replicaset, we need to make some changes in our deployment\'s securityContext section. Open the deployment file to edit:\n\nkubectl edit deployment web-server -n restricted\n\nEnter insert mode by typing i and change the securityContext section as follows:\n\nsecurityContext:\n    allowPrivilegeEscalation: false\n    capabilities:\n      drop:\n      - ALL\n    runAsNonRoot: true\n    seccompProfile:\n      type: RuntimeDefault\n\nAlso, remove runAsUser: 0 and then press Esc followed by :wq!. This will save the changes.\n\nYou should then see the pod in a running state:\n\nkubectl get pods -n restricted \nNAME                          READY   STATUS    RESTARTS   AGE\nweb-server-55549f978f-lgp8w   1/1     Running   0          5m',
        checks:
          'Has the deployment been fixed, and is the pod in a running state?\n\nDoes the deployment run with the namespace still enforcing restricted and the same image?',
        guide: {
          title: 'Pod Security Admission',
          url: 'https://kubernetes.io/docs/concepts/security/pod-security-standards/',
          keywords:
            'Pod Security Standards restricted; enforce baseline; Pod Security Admission',
          cli: 'kubectl describe rs -n NAMESPACE\nkubectl get ns --show-labels\nkubectl explain pod.spec.containers.securityContext',
          tip: 'PSA không xóa Pod cũ. Nếu yêu cầu Pod chạy, sửa template theo FailedCreate; nếu yêu cầu từ chối, label rồi xóa Pod, không xóa RS. runAsNonRoot không tự chọn UID; kiểm tra image nếu vẫn lỗi.',
          memorize:
            'restricted: runAsNonRoot, seccomp RuntimeDefault, drop ALL, allowPrivilegeEscalation false; baseline cấm hostPath.',
          status: 'Được phép',
          extra: [
            [
              'Namespace labels',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/',
              'Được phép',
            ],
            [
              'Cluster defaults',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-admission-controller/',
              'Được phép',
            ],
          ],
          topic: 'psa',
        },
      },
      {
        n: 10,
        topics: ['NetworkPolicy'],
        weight: '8/100',
        task: 'Deployment web-app is running in the products namespace.\n\nDatabase product-db is running in the database namespace.\n\nCreate a network policy named allow-traffic-to-products that allows traffic from product-db to the web-app workload, as well as all traffic originating from the payments namespace.\n\nUtilize the labels applied on the relevant resources.',
        solution:
          'First, find out the labels on the web-app deployment pod in the products namespace:\n\nkubectl get pods -n products --show-labels\nNAME                     READY   STATUS    RESTARTS   AGE    LABELS\nweb-app-64cd7668-bp8nv   1/1     Running   0          133m   app=web-app,pod-template-hash=64cd7668\n\nThen, find out the same for the product-db deployment pod in database namespace:\n\nkubectl get pods -n database --show-labels\nNAME                          READY   STATUS    RESTARTS   AGE   LABELS\nproduct-db-74b9dfd7cb-hr9vf   1/1     Running   0          20m   app=database,pod-template-hash=74b9dfd7cb\n\nThen, find the labels on the database and payments namespaces:\n\nkubectl get ns database --show-labels\nNAME       STATUS   AGE    LABELS\ndatabase   Active   137m   kubernetes.io/metadata.name=database\n\nkubectl get ns payments --show-labels\nNAME       STATUS   AGE    LABELS\npayments   Active   137m   kubernetes.io/metadata.name=payments\n\nFinally, create and apply the network policy yaml with the determined labels:\n\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata:\n  name: allow-traffic-to-products\n  namespace: products\nspec:\n  podSelector:\n    matchLabels:\n      app: web-app\n  policyTypes:\n  - Ingress\n  ingress:\n  - from:\n    - namespaceSelector:\n        matchLabels:\n          kubernetes.io/metadata.name: database\n      podSelector:\n        matchLabels:\n          app: database\n    - namespaceSelector:\n        matchLabels:\n          kubernetes.io/metadata.name: payments',
        checks:
          'Has the network policy allow-traffic-to-products been created?\n\nIs traffic allowed from product-db to web-app?\n\nIs traffic allowed from payments-app to web-app?\n\nIs traffic not allowed from a test app in the database namespace?\n\nIs traffic not allowed from a test app in the default namespace?',
        guide: {
          title: 'NetworkPolicy',
          url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
          keywords:
            'Network Policies; namespaceSelector podSelector; ipBlock except; default deny',
          cli: 'kubectl explain networkpolicy.spec.ingress.from\nkubectl explain networkpolicy.spec.egress.to\nkubectl explain networkpolicy.spec.egress.ports\nkubectl get pods -A --show-labels',
          tip: 'Một peer có cả hai selector = AND; hai phần tử list = OR. Policy additive; ipBlock except không phải explicit deny và có thể bị policy khác allow. Kiểm tra CNI, DNS TCP/UDP, IPv6 nếu cần.',
          memorize:
            'podSelector đích; policyTypes; ingress/from hoặc egress/to; ports cùng cấp from/to.',
          status: 'Được phép',
          extra: [],
          topic: 'net',
          specific:
            'Label product-db thực tế là app=database, không phải app=product-db.',
        },
      },
      {
        n: 11,
        topics: ['Pod hardening', 'Read-Only Filesystem'],
        weight: '4/100',
        task: 'Edit the gamma deployment in the galaxy namespace to ensure that all containers meet the following requirements:\n\nRun as user 1001\nDo not allow privilege escalation\nMount their file systems as read-only',
        solution:
          'The three requirements belong to two different levels of the pod template:\n\nRequirement\tField\tWhere it can be set\nRun as user 1001\trunAsUser: 1001\tPod security context (spec.template.spec.securityContext), which applies to every container. It can also be set in each container\'s security context.\nDo not allow privilege escalation\tallowPrivilegeEscalation: false\tContainer security context only (spec.template.spec.containers[*].securityContext)\nRead-only root file system\treadOnlyRootFilesystem: true\tContainer security context only (spec.template.spec.containers[*].securityContext)\nEdit the gamma deployment in the galaxy namespace:\n\nkubectl edit deployment gamma -n galaxy\n\nSet runAsUser once in the pod security context, and the two container-only fields in the security context of each container (c1 and c2):\n\nspec:\n  template:\n    spec:\n      securityContext:                    # pod security context\n        runAsUser: 1001\n      containers:\n      - name: c1\n        image: nginx:1.25.5\n        securityContext:                  # container security context\n          allowPrivilegeEscalation: false\n          readOnlyRootFilesystem: true\n        volumeMounts:\n        - mountPath: /var/cache/nginx\n          name: nginx-cache\n        - mountPath: /var/run\n          name: nginx-run\n      - name: c2\n        image: busybox:1.36\n        command:\n        - sleep\n        - "3600"\n        securityContext:                  # container security context\n          allowPrivilegeEscalation: false\n          readOnlyRootFilesystem: true\n\nSetting runAsUser: 1001 in each container\'s security context instead of the pod\'s is also correct.\n\nSave the file and exit. Verify:\n\nkubectl get deployment gamma -n galaxy -o jsonpath=\'{.spec.template.spec.securityContext}{"\\n"}{range .spec.template.spec.containers[*]}{.name}: {.securityContext}{"\\n"}{end}\'',
        checks:
          'Is the deployment edited to enable both containers to run as user 1001?\n\nIs the deployment edited to deny privilege escalation on both containers?\n\nIs the deployment edited to mount read-only file systems on both containers?',
        guide: {
          title: 'SecurityContext',
          url: 'https://kubernetes.io/docs/tasks/configure-pod-container/security-context/',
          keywords:
            'Configure a Security Context; readOnlyRootFilesystem; capabilities; runAsUser',
          cli: 'kubectl explain pod.spec.securityContext\nkubectl explain pod.spec.containers.securityContext\nkubectl rollout status deploy/NAME -n NS',
          tip: 'runAsUser có thể đặt Pod/container; container override Pod. readOnlyRootFilesystem và allowPrivilegeEscalation chỉ ở container. Giữ writable mounts cần thiết, kiểm tra mọi container/init container.',
          memorize:
            'runAsUser, runAsGroup, runAsNonRoot, capabilities.drop: [ALL], allowPrivilegeEscalation: false, readOnlyRootFilesystem: true.',
          status: 'Được phép',
          extra: [],
          topic: 'sc',
        },
      },
      {
        n: 12,
        topics: ['Ingress', 'TLS Secret', 'Traefik'],
        weight: '5/100',
        task: 'A deployment rocket-server is exposed using the service of the same name in the space namespace.\n\nCreate an ingress resource named rocket-ingress to load balance the incoming traffic to the workload on path /.\n\nUse the hostname rocket-server.local in the Ingress rules.\n\nUtilize the TLS certificate stored in a secret named rocket-tls in the space namespace so that it enables TLS traffic on that ingress resource.\n\nThe nginx IngressClass is served by the Traefik ingress controller in the traefik namespace. To test the ingress from the controlplane, map rocket-server.local in /etc/hosts to the CLUSTER-IP of the traefik service (kubectl get svc -n traefik), then run curl -k https://rocket-server.local.\n\nHTTP-to-HTTPS redirection is not part of this task.',
        solution:
          'Run the command:\n\nk describe deployment rocket-server -n space\n\nand check the Port field under Pod Template -> Containers.\n\nThen create and apply the following ingress yaml file:\n\napiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata:\n  name: rocket-ingress\n  namespace: space\nspec:\n  ingressClassName: nginx\n  tls:\n    - hosts:\n        - rocket-server.local\n      secretName: rocket-tls\n  rules:\n    - host: rocket-server.local\n      http:\n        paths:\n          - path: /\n            pathType: Prefix\n            backend:\n              service:\n                name: rocket-server\n                port:\n                  number: 80\n\nNote: The ingress controller in this cluster is Traefik, running its Kubernetes Ingress NGINX provider. It serves the nginx IngressClass and understands the nginx.ingress.kubernetes.io/* annotations, so the Ingress above is the same one you would write for ingress-nginx.\n\nNote: No annotation is needed. The tls section with the rocket-tls secret is what enables HTTPS. The nginx.ingress.kubernetes.io/ssl-redirect annotation only controls whether plain HTTP requests are redirected to HTTPS (it is already on by default when the Ingress has a tls section); the task does not ask for it and the checks do not look for it.\n\nOnce that is done, check the IP address under the CLUSTER-IP header of the traefik service:\n\nkubectl get svc -n traefik\n\nNAME      TYPE       CLUSTER-IP     EXTERNAL-IP    PORT(S)\ntraefik   NodePort   10.104.11.7    <none>         80:31080/TCP,443:31443/TCP\n\nThen add this IP to the /etc/hosts file:\n\necho "<INGRESS-IP> rocket-server.local" | sudo tee -a /etc/hosts\n\nFinally you can check the working:\n\ncurl -k https://rocket-server.local\n\nYou should see the nginx welcome page.',
        checks:
          'Is the ingress resource correctly created?\n\nHas the ingress TLS secret been attached?\n\nDoes the ingress route to the correct path and port?\n\nIs curl working for the HTTPS connection via the ingress?',
        guide: {
          title: 'Ingress TLS',
          url: 'https://kubernetes.io/docs/concepts/services-networking/ingress/#tls',
          keywords:
            'Ingress TLS; ingressClassName; kubectl create ingress; rewrite-target; ssl-redirect',
          cli: 'kubectl create ingress --help\nkubectl explain ingress.spec.tls\nkubectl get svc -n traefik\nkubectl get svc -n space',
          tip: 'Dùng Service port, không phải targetPort. Đề 1 dùng CLUSTER-IP, đề 2/3 dùng EXTERNAL-IP thực tế (có thể là spec.externalIPs). Nếu test NodePort dùng IP node và curl --resolve để đúng SNI. Annotation redirect không tự bật TLS.',
          memorize:
            '--rule="HOST/=SERVICE:PORT,tls=SECRET"; secret cùng namespace; pathType Prefix.',
          status: 'Được phép',
          extra: [
            [
              'NGINX annotations',
              'https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/annotations/',
              'Được phép',
            ],
          ],
          topic: 'ing',
        },
      },
      {
        n: 13,
        topics: ['RBAC', 'RoleBinding'],
        weight: '6/100',
        task: "A developer named martin needs access to work on the dev-a, dev-b, and dev-z namespaces. He should have the ability to carry out any operation on any pod in the dev-a and dev-b namespaces. However, on the dev-z namespace, he should only have the permission to get and list the pods.\n\nThe current setup is too permissive and violates the above condition. Use the above requirement and secure martin's access in the cluster. You may re-create objects; however, ensure to use the same names as the ones in currently in effect.",
        solution:
          'The role called dev-user-access has been created for all three namespaces: dev-a, dev-b and dev-z. However, the role in the dev-z namespace grants martin access to all operation on all pods. To fix this, delete and re-create the role using the following YAML:\n\n\napiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata:\n    name: dev-user-access\n    namespace: dev-z\nrules:\n  - apiGroups:\n    - ""\n    resources:\n    - pods\n    verbs:\n    - get\n    - list',
        checks:
          'Does martin have unrestricted access to all pods in dev-a, and is dev-z limited to get and list?\n\nDoes martin have unrestricted access to all pods in dev-b, and is dev-z limited to get and list?\n\nCan martin only list and get pods in dev-z?',
        guide: {
          title: 'RBAC',
          url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
          keywords:
            'Using RBAC Authorization; RoleBinding; kubectl auth can-i',
          cli: 'kubectl auth can-i --help\nkubectl create role --help\nkubectl create rolebinding --help\nkubectl get rolebinding -A -o wide\nkubectl get clusterrolebinding -o wide',
          tip: 'RBAC additive, không có deny; kiểm tra group bindings. roleRef immutable; rules sửa được. pods không bao gồm pods/exec. Quyền tạo binding không tự cho phép bind cluster-admin nếu thiếu bind hoặc quyền tương ứng.',
          memorize:
            'apiGroups: [""] cho pods/secrets/configmaps; --as=USER; --as=system:serviceaccount:NS:SA.',
          status: 'Được phép',
          extra: [],
          topic: 'rbac',
        },
      },
      {
        n: 14,
        topics: ['Audit Policy', 'API server hardening'],
        weight: '10/100',
        task: 'You need to enable auditing on this cluster. A basic policy file is available at /etc/kubernetes/cluster-policy.yaml.\n\nThe logs should be stored at /var/log/cluster-audit.log. The logs should be retained for 10 days and should not exceed 10MB. A maximum of 3 files should be kept at a time.\n\nAfter you enable auditing on the cluster, update the basic policy file to track the following:\n\nDelete activity on secrets in the kube-system namespace at the Metadata level\nChanges to deployments in the default namespace at the Request level\nAll other requests at the Metadata level\nMake sure your changes to the policy file are in effect.\n\nNote: A copy of the kube-apiserver.yaml is kept in ~/ so that you can revert if the configuration goes wrong. Make sure kube-apiserver is working fine for the sake of grading the exam.\n\nNOTE: keep any copy of the kube-apiserver manifest outside /etc/kubernetes/manifests/ (for example in /root/): the kubelet runs every file in that folder, so a backup there can start the old kube-apiserver instead of yours.',
        solution:
          'First complete the /etc/kubernetes/cluster-policy.yaml:\n\napiVersion: audit.k8s.io/v1\nkind: Policy\nomitStages:\n  - "RequestReceived"\nrules:\n  - level: Metadata\n    verbs: ["delete"]\n    resources:\n      - group: ""\n        resources: ["secrets"]\n    namespaces: ["kube-system"]\n  - level: Request\n    verbs: ["create", "update", "patch", "delete"]\n    resources:\n      - group: "apps"\n        resources: ["deployments"]\n    namespaces: ["default"]\n  - level: Metadata\n\nThen add/modify the properties in the vi /etc/kubernetes/manifests/kube-apiserver.yaml file. First add these flags:\n\n- --audit-policy-file=/etc/kubernetes/cluster-policy.yaml\n- --audit-log-path=/var/log/cluster-audit.log\n- --audit-log-maxage=10\n- --audit-log-maxbackup=3\n- --audit-log-maxsize=10\n\nUnder volumes section in the same file, add the following:\n\nvolumes:\n  - name: audit-policy\n    hostPath:\n      path: /etc/kubernetes/cluster-policy.yaml\n      type: File\n  - name: varlog\n    hostPath:\n      path: /var/log\n      type: Directory\n\nUnder volumeMounts section in the same file, add the following as well:\n\n- mountPath: /etc/kubernetes/cluster-policy.yaml\n  name: audit-policy\n  readOnly: true\n- mountPath: /var/log\n  name: varlog\n\nSave and exit the file. Then run the following command to check the status of the api server and other components:\n\nkubectl get pods -n kube-system\n\nWait till all components come up in a running state.\n\nFinally, check the status of the log file:\n\nls -l /var/log/cluster-audit.log\n\nThe file should be automatically created and should now start storing logs.',
        checks:
          'Does /var/log/cluster-audit.log exist with the logs written to it?\n\nDoes auditing follow the mentioned parameters as specified in the question?\n\nIs the delete activity on secrets tracked at the Metadata level in the kube-system namespace?\n\nIs the edit activity on deployments tracked at the Request level in the default namespace?',
        guide: {
          title: 'API server Auditing',
          url: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/',
          keywords:
            'Auditing; Audit policy; audit-log-maxbackup; audit-policy-file',
          cli: 'grep -n audit /etc/kubernetes/manifests/kube-apiserver.yaml\ncrictl ps -a --name kube-apiserver\ncrictl logs CONTAINER_ID\nkubectl get --raw=/readyz',
          tip: 'Backup ngoài manifests; viết policy trước; mount policy readOnly và cả /var/log để rotate. Rule đầu tiên match. Policy không hot reload; restart API nếu chỉnh sau. maxbackup=3 là 3 backup + file active.',
          memorize:
            'audit.k8s.io/v1; levels None/Metadata/Request/RequestResponse; group apps; 5 audit flags.',
          status: 'Được phép',
          extra: [
            [
              'API server flags',
              'https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/',
              'Được phép',
            ],
          ],
          topic: 'audit',
        },
      },
      {
        n: 15,
        topics: ['Admission controller / Webhook', 'ImagePolicyWebhook', 'API server hardening', 'Supply Chain Security'],
        weight: '8/100',
        task: 'We need to ensure that when pods are created in this cluster, they cannot use the latest image tag, irrespective of the repository being used.\n\nTo achieve this, a simple Admission Webhook Server has been developed and deployed. A service called image-bouncer-webhook is deployed in the cluster. This Webhook server ensures that the developers of the team cannot use the latest image tag. Use the following specs to integrate it with the cluster using an ImagePolicyWebhook:\n\nCreate a new admission configuration file admission-configuration.yaml in /root/CKS/ImagePolicy/ on the controlplane. This directory is already mounted on the kube-apiserver at /etc/admission-controllers, so inside the API server the file is /etc/admission-controllers/admission-configuration.yaml.\n\nThe kubeconfig file with the credentials to connect to the webhook server is /root/CKS/ImagePolicy/admission-kubeconfig.yaml. Reference it in the admission configuration by its path inside the API server: /etc/admission-controllers/admission-kubeconfig.yaml.\n\nEnsure that if the latest tag is used, the request must be rejected at all times.\n\nEnable the Admission Controller.\n\nFinally, delete the existing pod in the magnum namespace that violates the policy and recreate it, ensuring the same image but using tag 1.27.\n\nNOTE: If the kube-apiserver becomes unresponsive, this can affect the validation of this exam. In such a case, restore the kube-apiserver using the backup file created at: /root/backup/kube-apiserver.yaml. Wait for the API to be available again and proceed.\n\nNOTE: keep any copy of the kube-apiserver manifest outside /etc/kubernetes/manifests/ (for example in /root/): the kubelet runs every file in that folder, so a backup there can start the old kube-apiserver instead of yours.',
        solution:
          "Create the below admission-configuration.yaml inside /root/CKS/ImagePolicy directory in the controlplane node:\n\napiVersion: apiserver.config.k8s.io/v1\nkind: AdmissionConfiguration\nplugins:\n- name: ImagePolicyWebhook\n  configuration:\n    imagePolicy:\n      kubeConfigFile: /etc/admission-controllers/admission-kubeconfig.yaml\n      allowTTL: 50\n      denyTTL: 50\n      retryBackoff: 500\n      defaultAllow: false\n\nThe /root/CKS/ImagePolicy is mounted at the path /etc/admission-controllers directory in the kube-apiserver. So, you can directly place the files under /root/CKS/ImagePolicy.\n\nHere is a snippet of the volume and volumeMounts (already added to apiserver config, you don't need to do anything here):\n\n  containers:\n  .\n  .\n  .\n  volumeMounts:\n  - mountPath: /etc/admission-controllers\n      name: admission-controllers\n      readOnly: true\n\n  volumes:\n  - hostPath:\n      path: /root/CKS/ImagePolicy/\n      type: DirectoryOrCreate\n    name: admission-controllers\n\nNext, update the kube-apiserver command flags and add ImagePolicyWebhook to the enable-admission-plugins flag. Use the configuration file that was created in the previous step as the value of admission-control-config-file.\n\nNote: Remember, this command will be run inside the kube-apiserver container, so the path must be /etc/admission-controllers/admission-configuration.yaml (mounted from /root/CKS/ImagePolicy in controlplane).\n\nEdit the kube-apiserver manifest file:\n\nvi /etc/kubernetes/manifests/kube-apiserver.yaml\n\nto add the following flags under spec.containers.command:\n\n    - --admission-control-config-file=/etc/admission-controllers/admission-configuration.yaml\n    - --enable-admission-plugins=NodeRestriction,ImagePolicyWebhook\n\nIn case we mess up while solving the question, API server could become unresponsive.\nFor example:\n\nThe connection to the server controlplane:6443 was refused - did you specify the right host or port?\n\nIn such case scenario restore kube-apiserver to it's default state using the backup provided at /root/backup/kube-apiserver.yaml\nRun the below command to restore the kube-apiserver initial state:\n\ncp -v /root/backup/kube-apiserver.yaml /etc/kubernetes/manifests\n\nRemediate the Non-Compliant Pod\nAfter the ImagePolicyWebhook is active, you must fix the existing app-0403 pod in the magnum namespace, as it violates the new policy, and , Admission controllers only check new requests; they don't affect pods that are already running.\n\nGet the Pod's Definition\nFirst, get the YAML definition of the running pod and save it to a file.\nkubectl get pod app-0403 -n magnum -o yaml > app-0403-fix.yaml\n\nClean and Edit the YAML\nNow, edit the file. The YAML you just saved contains live, system-managed fields. You must clean it up before you can re-apply it.\nvi app-0403-fix.yaml\n\nChange:\n\nimage: gcr.io/google-containers/busybox\n\nto:\n\nimage: gcr.io/google-containers/busybox:1.27\n\nSave and exit the file.\n\nDelete the Old Pod\nYou must delete the running pod before you can create a new one with the same name.\nkubectl delete pod app-0403 -n magnum\n\nApply the Fixed Manifest\nFinally, create the new, compliant pod from your corrected YAML file. The webhook will inspect this request and allow it.\nkubectl apply -f app-0403-fix.yaml",
        checks:
          'Is the ImagePolicyWebhook enabled and the API server running?\n\nIs the policy implemented?\n\nIs the pod recreated with the correct image?\n\nIs the recreated pod running with tag 1.27?',
        guide: {
          title: 'ImagePolicyWebhook',
          url: 'https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#imagepolicywebhook',
          keywords:
            'ImagePolicyWebhook; AdmissionConfiguration; defaultAllow; kubeConfigFile',
          cli: 'grep -E "admission|runtime-config" /etc/kubernetes/manifests/kube-apiserver.yaml\nkubectl run test --image=nginx:latest --dry-run=server\ncrictl ps -a --name kube-apiserver',
          tip: 'Dùng đúng đường dẫn trong container; giữ plugin cũ. defaultAllow false là fail-closed. Đáp án nguồn dùng TTL 50; kiểm tra version nếu cần runtime-config imagepolicy.k8s.io/v1alpha1=true theo docs. Test tag hợp lệ và không hợp lệ.',
          memorize:
            'apiserver.config.k8s.io/v1; imagePolicy.kubeConfigFile; defaultAllow: false; --admission-control-config-file.',
          status: 'Được phép',
          extra: [],
          topic: 'image',
          specific:
            'Pod app-0403, image gcr.io/google-containers/busybox:1.27; đường dẫn host /root/CKS/ImagePolicy, trong API server /etc/admission-controllers. Backup /root/backup/kube-apiserver.yaml.',
        },
      },
    ],
  },
  {
    name: 'Mock test 2',
    domainQuestions: {
      'cluster-setup': [1, 2, 9],
      'cluster-hardening': [3, 5],
      'system-hardening': [10, 13],
      'microservice-vulnerabilities': [6, 14, 15],
      'supply-chain': [7, 8, 11],
      'runtime-security': [4, 12],
    },
    questions: [
      {
        n: 1,
        topics: ['NetworkPolicy'],
        weight: '4/100',
        task: 'A pod called redis-backend has been created in the prod-x12cs namespace. It has been exposed as a service of type ClusterIP. The pod listens on TCP port 6379.\nCreate a network policy called allow-redis-access to lock down access to this pod only for the following:\nAny pod in the same namespace with the label backend=prod-x12cs\nAll pods in the prod-yx13cs namespace\nEnsure that traffic is only allowed on TCP port 6379.\nAll other incoming connections should be blocked.\nUse the existing labels when creating the network policy.',
        solution:
          'Create a network policy using the YAML below:\n\n\n---\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata:\n  name: allow-redis-access\n  namespace: prod-x12cs\nspec:\n  podSelector:\n    matchLabels:\n      run: redis-backend\n  policyTypes:\n  - Ingress\n  ingress:\n  - from:\n    - namespaceSelector:\n        matchLabels:\n          kubernetes.io/metadata.name: prod-yx13cs\n    - podSelector:\n        matchLabels:\n          backend: prod-x12cs\n    ports:\n    - protocol: TCP\n      port: 6379\nInstead of kubernetes.io/metadata.name: prod-yx13cs in the above yaml, you can also use access: redis.',
        checks:
          'Is Network Policy applied on the correct pods?\nIs the incoming traffic allowed from pods in prod-yx13cs namespace?\nIs the incoming traffic allowed from pods with label backend=prod-x12cs ?\nIs the ingress traffic restricted to port 6379?',
        guide: {
          title: 'NetworkPolicy',
          url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
          keywords:
            'Network Policies; namespaceSelector podSelector; ipBlock except; default deny',
          cli: 'kubectl explain networkpolicy.spec.ingress.from\nkubectl explain networkpolicy.spec.egress.to\nkubectl explain networkpolicy.spec.egress.ports\nkubectl get pods -A --show-labels',
          tip: 'Một peer có cả hai selector = AND; hai phần tử list = OR. Policy additive; ipBlock except không phải explicit deny và có thể bị policy khác allow. Kiểm tra CNI, DNS TCP/UDP, IPv6 nếu cần.',
          memorize:
            'podSelector đích; policyTypes; ingress/from hoặc egress/to; ports cùng cấp from/to.',
          status: 'Được phép',
          extra: [],
          topic: 'net',
          specific:
            'Label đích theo nguồn là run=redis-backend. Peer cùng namespace backend=prod-x12cs; peer namespace prod-yx13cs; TCP 6379.',
        },
      },
      {
        n: 2,
        topics: ['Cilium', 'NetworkPolicy'],
        weight: '4/100',
        task: 'There is an existing CiliumNetworkPolicy\ndefault-allow in the namespace team-azure, which allows all traffic.\nIn the namespace team-azure, create a CiliumNetworkPolicy as follows:\nCreate a Layer 3 policy named p1 that denies outgoing traffic from Pods with the label role=messenger to Pods with the label role=database.',
        solution:
          'We create a deny policy:\n\n\napiVersion: "cilium.io/v2"\nkind: CiliumNetworkPolicy\nmetadata:\n  name: p1\n  namespace: team-azure\nspec:\n  endpointSelector:\n    matchLabels:\n      role: messenger\n  egressDeny:\n  - toEndpoints:\n    - matchLabels:\n        role: database\nUse the below command to check the network connection. Change IP address of database pod below and check.\nGet IP address\n\n\nkubectl get pod -n team-azure database-pod -o jsonpath=\'{.status.podIP}\'\nUse the ipaddress below and check connectvity\n\n\nkubectl exec -n team-azure messenger-pod -- curl -m 3 <IP Address>:80',
        checks:
          'Is the cilium policy created ?\nIs the cilium network policy working as expected?',
        guide: {
          title: 'Cilium deny',
          url: 'https://docs.cilium.io/en/stable/security/policy/deny/',
          keywords:
            'Deny Policies; egressDeny; toEndpoints; endpointSelector',
          cli: 'kubectl explain cnp.spec.egressDeny\nkubectl explain cnp.spec.egressDeny.toEndpoints\nkubectl get cnp -n team-azure',
          tip: 'Deny thắng Allow; giữ default-allow. Layer 3 không cần toPorts. CNP namespace-scoped, kiểm tra namespace selector nếu cross-namespace.',
          memorize:
            'cilium.io/v2; endpointSelector; egressDeny/toEndpoints.',
          status: 'Được phép',
          extra: [],
          topic: 'cilium',
        },
      },
      {
        n: 3,
        topics: ['ServiceAccount token', 'ServiceAccount'],
        weight: '10/100',
        task: 'A pod named apps-cluster-dash has been created in the gamma namespace using a service account called cluster-view. This service account has been granted additional permissions as compared to the default service account and can view resources cluster-wide on this Kubernetes cluster. While these permissions are important for the application in this pod to work, the secret token is still mounted on this pod.\nSecure the pod in such a way that the secret token is no longer mounted on this pod. You may delete and recreate the pod.',
        solution:
          'Update the Pod to use the field automountServiceAccountToken: false\nUsing this option makes sure that the service account token secret is not mounted in the pod at the location /var/run/secrets/kubernetes.io/serviceaccount\nAlso, we need to remove the serviceAccountToken as it should not be explicitly defined within any custom volumes.\nSample YAML shown below:\n\n\napiVersion: v1\nkind: Pod\nmetadata:\n  labels:\n    run: apps-cluster-dash\n  name: apps-cluster-dash\n  namespace: gamma\nspec:\n  containers:\n    - image: nginx\n      name: apps-cluster-dash\n      volumeMounts:\n        - mountPath: /var/run/secrets/kubernetes.io/serviceaccount\n          name: kube-api-access-c4mdx\n          readOnly: true\n  serviceAccountName: cluster-view\n  automountServiceAccountToken: false\n  volumes:\n    - name: kube-api-access-c4mdx\n      projected:\n        defaultMode: 420\n        sources:\n          - configMap:\n              items:\n                - key: ca.crt\n                  path: ca.crt\n              name: kube-root-ca.crt\n          - downwardAPI:\n              items:\n                - fieldRef:\n                    apiVersion: v1\n                    fieldPath: metadata.namespace\n                  path: namespace',
        checks:
          'Is the pod created with a cluster-view service account?\nIs the secret token not mounted in the pod?',
        guide: {
          title: 'ServiceAccount / Projected volume',
          url: 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/',
          keywords:
            'automountServiceAccountToken; serviceAccountToken projected volume',
          cli: 'kubectl explain pod.spec.automountServiceAccountToken\nkubectl explain pod.spec.volumes.projected.sources.serviceAccountToken\nkubectl create sa --help',
          tip: 'Pod-level automount ghi đè SA. Khi recreate từ live YAML, bỏ token volume tự sinh nếu không muốn mount. Nếu đề yêu cầu projected token thì khai báo thủ công; audience phải phù hợp bên nhận. Với bài chỉ disable token, không thêm projected token mới.',
          memorize:
            'automountServiceAccountToken: false; serviceAccountName; projected.sources.serviceAccountToken.path.',
          status: 'Được phép',
          extra: [
            [
              'Projected volumes',
              'https://kubernetes.io/docs/concepts/storage/projected-volumes/',
              'Được phép',
            ],
          ],
          topic: 'sa',
          specific:
            'Đáp án nguồn giữ CA và namespace trong projected volume nhưng bỏ serviceAccountToken. Có thể bỏ cả volume/mount tự sinh nếu ứng dụng không cần CA/namespace.',
        },
      },
      {
        n: 4,
        topics: ['Falco'],
        weight: '8/100',
        task: 'A pod in the sahara namespace has generated alerts that a shell was opened inside the container.\nTo recognize such alerts, set the priority to ALERT and change the format of the output so that it looks like the below:\nALERT timestamp of the event without nanoseconds,User ID,the container id,the container image repository\nMake sure to update the rule such that the changes persist across Falco updates.\nYou can refer the falco documentation Here',
        solution:
          'Add the below rule to /etc/falco/falco_rules.local.yaml and restart the falco service to override the current rule.\n\n\n\n- rule: Terminal shell in container\n  desc: A shell was used as the entrypoint/exec point into a container with an attached terminal.\n  condition: >\n    spawned_process and container\n    and shell_procs and proc.tty != 0\n    and container_entrypoint\n    and not user_expected_terminal_shell_in_container_conditions\n  output: >\n    %evt.time.s,%user.uid,%container.id,%container.image.repository\n  priority: ALERT\n  tags: [container, shell, mitre_execution]\nUse the falco documentation to use the correct sysdig filters in the output.\n\nFor example, the evt.time.s filter prints the timestamp for the event without nano seconds. This is clearly described in the falco documentation here - https://falco.org/docs/rules/supported-fields/#evt-field-class',
        checks:
          'Are the rules updated according to the new format?\nIs falco running?',
        guide: {
          title: 'Falco',
          url: 'https://falco.org/docs/rules/supported-fields/',
          keywords:
            'Terminal shell in container; Write below binary dir; evt.time.s; user.uid; container.image.repository',
          cli: 'falco --help\nfalco --list=syscall | grep -E "evt.time|user.uid|container.id|proc.name"\n grep -n -A 20 "rule: Terminal shell in container" /etc/falco/falco_rules.yaml\nsystemctl list-units --type=service | grep falco',
          tip: 'Local rules load sau default. Giữ condition gốc; dùng override nếu phiên bản hỗ trợ hoặc copy rule. Falco tự thêm timestamp và priority. Kiểm tra JSON output, thư mục log và service thực tế.',
          memorize:
            '/etc/falco/falco_rules.local.yaml; priority; output; %evt.time.s; restart Falco.',
          status: 'Được phép',
          extra: [
            [
              'Override rules',
              'https://falco.org/docs/concepts/rules/overriding/',
              'Được phép',
            ],
            [
              'Falco configuration',
              'https://falco.org/docs/reference/daemon/config-options/',
              'Được phép',
            ],
          ],
          topic: 'falco',
        },
      },
      {
        n: 5,
        topics: ['RBAC', 'RoleBinding'],
        weight: '5/100',
        task: "martin is a developer who needs access to work on the dev-a, dev-b, and dev-z namespaces. He should be able to perform any operation on any pod in the dev-a and dev-b namespaces. However, in the dev-z namespace, he should only have permission to get and list the pods.\nThe current setup is too permissive and violates the above condition. Use the above requirement to secure martin's access in the cluster. You may re-create objects, but ensure they retain their existing names.",
        solution:
          'The role called dev-user-access has been created for all three namespaces: dev-a, dev-b and dev-z. However, the role in the dev-z namespace grants martin access to all operation on all pods. To fix this, delete and re-create the role using the following YAML:\n\n\n\napiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata:\n    name: dev-user-access\n    namespace: dev-z\nrules:\n  - apiGroups:\n    - ""\n    resources:\n    - pods\n    verbs:\n    - get\n    - list',
        checks:
          'Does martin have unrestricted access to all pods in dev-a?\nDoes martin have unrestricted access to all pods in dev-b?\nCan martin only list and get pods in dev-z?',
        guide: {
          title: 'RBAC',
          url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
          keywords:
            'Using RBAC Authorization; RoleBinding; kubectl auth can-i',
          cli: 'kubectl auth can-i --help\nkubectl create role --help\nkubectl create rolebinding --help\nkubectl get rolebinding -A -o wide\nkubectl get clusterrolebinding -o wide',
          tip: 'RBAC additive, không có deny; kiểm tra group bindings. roleRef immutable; rules sửa được. pods không bao gồm pods/exec. Quyền tạo binding không tự cho phép bind cluster-admin nếu thiếu bind hoặc quyền tương ứng.',
          memorize:
            'apiGroups: [""] cho pods/secrets/configmaps; --as=USER; --as=system:serviceaccount:NS:SA.',
          status: 'Được phép',
          extra: [],
          topic: 'rbac',
        },
      },
      {
        n: 6,
        topics: ['Pod Security Standards'],
        weight: '7/100',
        task: "There is a deployment named hacker in the namespace team-red, which mounts /run/containerd as a hostPath volume on the Node where it's running.\nThis means that the Pod can access various data about other containers running on the same Node.\nTo prevent this, configure the team-red namespace to enforce the baseline Pod Security Standard. Once completed, delete the Pod from the\ndeployment mentioned above.\nCheck the ReplicaSet events and write the event lines containing the reason why the Pod isn't recreated into /opt/course/logs.txt.\nNote: You may see multiple identical event lines with the same error. Paste only one of them in the logs.txt file - preferably the last one.",
        solution:
          'Now we configure the requested label:\n\n\nk edit ns team-red\n\n\n\n\napiVersion: v1\nkind: Namespace\nmetadata:\n  labels:\n    kubernetes.io/metadata.name: team-red\n    pod-security.kubernetes.io/enforce: baseline # add\n  name: team-red\nThis should already be enough for the default Pod Security Admission Controller to pick up on that change.\nLet\'s test it and delete the Pod to see if it\'ll be recreated or fails, it should fail!\n\n\nk -n team-red get pod\n\n\n\n\nNAME                     READY   STATUS    RESTARTS   AGE\nhacker-f74b9f47d-6lz8f   1/1     Running   0          2m57s\n\n\n\n\nk -n team-red delete pod hacker-f74b9f47d-6lz8f --force --grace-period=0\n\n\n\n\npod "hacker-f74b9f47d-6lz8f" deleted\n\n\n\n\nk -n team-red get pod\n\n\n\n\nNo resources found in team-red namespace.\nUsually the ReplicaSet of a Deployment would recreate the Pod if deleted, here we see this doesn\'t happen. Let\'s check why:\n\n\nk -n team-red get rs\n\n\n\n\nNAME               DESIRED   CURRENT   READY   AGE\nhacker-f74b9f47d   1         0         0       3m35s\n\n\n\n\nk -n team-red describe rs hacker-f74b9f47d\n\n\n\n\nName:           hacker-f74b9f47d\nNamespace:      team-red\n...\nEvents:\n  Type     Reason            Age                  From                   Message\n  ----     ------            ----                 ----                   -------\n  Warning  FailedCreate      16m                  replicaset-controller  Error creating: pods "hacker-f74b9f47d-x47pz" is forbidden: violates PodSecurity "baseline:latest": hostPath volumes (volume "containerd-volume")\n  Warning  FailedCreate      5m17s (x9 over 16m)  replicaset-controller  (combined from similar events): Error creating: pods "hacker-f74b9f47d-jk9fn" is forbidden: violates PodSecurity "baseline:latest": hostPath volumes (volume "containerd-volume")\nFinally we write the reason into the requested file so that scoring will be happy too!\n\n\ncat /opt/course/logs.txt\n\n\n\n\nWarning  FailedCreate      5m17s (x9 over 16m)  replicaset-controller  (combined from similar events): Error creating: pods "hacker-f74b9f47d-jk9fn" is forbidden: violates PodSecurity "baseline:latest": hostPath volumes (volume "containerd-volume")\nPod Security Standards can give a great base level of security!',
        checks:
          'Is the pod in the team-red namespace deleted?\nAre the replicaset events written to /opt/course/logs.txt?',
        guide: {
          title: 'Pod Security Admission',
          url: 'https://kubernetes.io/docs/concepts/security/pod-security-standards/',
          keywords:
            'Pod Security Standards restricted; enforce baseline; Pod Security Admission',
          cli: 'kubectl describe rs -n NAMESPACE\nkubectl get ns --show-labels\nkubectl explain pod.spec.containers.securityContext',
          tip: 'PSA không xóa Pod cũ. Nếu yêu cầu Pod chạy, sửa template theo FailedCreate; nếu yêu cầu từ chối, label rồi xóa Pod, không xóa RS. runAsNonRoot không tự chọn UID; kiểm tra image nếu vẫn lỗi.',
          memorize:
            'restricted: runAsNonRoot, seccomp RuntimeDefault, drop ALL, allowPrivilegeEscalation false; baseline cấm hostPath.',
          status: 'Được phép',
          extra: [
            [
              'Namespace labels',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/',
              'Được phép',
            ],
            [
              'Cluster defaults',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-admission-controller/',
              'Được phép',
            ],
          ],
          topic: 'psa',
          specific:
            'Lấy một event thật: kubectl describe rs RS -n team-red | grep "violates PodSecurity" | tail -n 1 > /opt/course/logs.txt. Kiểm tra wc -l.',
        },
      },
      {
        n: 7,
        topics: ['Dockerfile hardening', 'Supply Chain Security'],
        weight: '5/100',
        task: 'There is a Dockerfile named unsecure.Dockerfile located at /opt/course/image/.\nDevSecOps has asked you to improve this image by:\nChanging the base image to alpine:3.12\nNot installing curl\nUpdating nginx to use the version constraint >=1.18.0\nRunning the main process as user myuser\nDo not add any new lines to the Dockerfile - only modify the existing ones.',
        solution:
          'Modify the Dockerfile as required:\n\n\nFROM alpine:3.12\nRUN apk update && apk add vim nginx>=1.18.0\nRUN addgroup -S myuser && adduser -S myuser -G myuser\nCOPY ./run.sh run.sh\nRUN ["chmod", "+x", "./run.sh"]\nUSER myuser\nENTRYPOINT ["/bin/sh" , "./run.sh"]',
        checks: 'Is the Dockerfile modified?',
        guide: {
          title: 'Dockerfile hardening',
          url: 'https://docs.docker.com/reference/dockerfile/',
          keywords:
            'Dockerfile USER; apk version constraint; distroless exec form; build secrets',
          cli: 'man docker-build\ndocker build --help\napk add --help  # nếu apk có sẵn',
          tip: "Quote version constraint: apk add 'nginx>=1.18.0' (dấu > có thể redirect). Giữ số dòng theo đề. COPY secret rồi rm vẫn lộ trong layer. Distroless không có shell; binary cần executable và tương thích thư viện.",
          memorize:
            'FROM, RUN, COPY, USER, ENTRYPOINT exec form; ARG/ENV không dùng cho secrets.',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [],
          topic: 'dockerfile',
          specific:
            "Đáp án gốc thiếu quote ở nginx>=1.18.0. Dùng RUN apk update && apk add vim 'nginx>=1.18.0' trên cùng dòng để tránh shell redirect.",
        },
      },
      {
        n: 8,
        topics: ['Pod hardening', 'Kubesec', 'Static Analysis'],
        weight: '8/100',
        task: 'A pod definition file has been created at /root/CKS/simple-pod.yaml . Use the kubesec tool to generate a report for this pod definition file and fix the major issues so that the subsequent scan passes.\nEdit /root/CKS/simple-pod.yaml in place.\nOnce done, generate the report again and save it to the file /root/CKS/kubesec-report.txt',
        solution:
          'Remove the SYS_ADMIN capability from the container for the simple-webapp-1 pod in the POD definition file and re-run the scan.\n\n\ncontrolplane $ kubesec scan /root/CKS/simple-pod.yaml > /root/CKS/kubesec-report.txt\nThe fixed report should PASS with a message like this:\n\n\n[\n  {\n    "object": "Pod/simple-webapp-1.default",\n    "valid": true,\n    "fileName": "simple-pod.yaml",\n    "message": "Passed with a score of 0 points",\n    "score": 0,\n  },\n.\n.\n.',
        checks:
          'Is the pod definition file fixed?\nIs the pass report generated and saved at /root/CKS/kubesec-report.txt?',
        guide: {
          title: 'Kubesec',
          url: 'https://kubesec.io/',
          keywords: 'kubesec scan; scoring critical; SYS_ADMIN',
          cli: 'kubesec --help\nkubesec scan --help\nkubesec scan /root/CKS/simple-pod.yaml | jq ".[].scoring.critical"',
          tip: 'Nguồn chỉ yêu cầu bỏ SYS_ADMIN ở simple-webapp-1. Không cần apply Pod nếu đề chỉ sửa file. valid true không đồng nghĩa pass; score 0 có thể pass.',
          memorize:
            'kubesec scan FILE > REPORT; bỏ critical theo selector.',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [],
          topic: 'kubesec',
        },
      },
      {
        n: 9,
        topics: ['Ingress', 'TLS Secret', 'Traefik'],
        weight: '10/100',
        task: 'There is a deployment named rocket-server, which is exposed by a service of the same name in the space namespace.\nCreate an ingress resource named rocket-ingress to load balance the incoming traffic to the workload on path /.\nUse the hostname rocket-server.local for the Ingress rules.\nUse the TLS certificate stored in the rocket-tls secret in the space namespace to enable TLS traffic on the ingress resource.\nMake sure to add the IP of the ingress controller (Traefik) matching the rocket-server.local DNS to the /etc/hosts file. You will find it under the EXTERNAL-IP column of kubectl get svc -n traefik. The nginx IngressClass is served by Traefik.',
        solution:
          'Run the command:\n\n\nk describe deployment rocket-server -n space\nand check the Port field under Pod Template -> Containers.\nThen create and apply the following ingress yaml file:\n\n\napiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata:\n  name: rocket-ingress\n  namespace: space\n  annotations:\n    nginx.ingress.kubernetes.io/ssl-redirect: "true"\nspec:\n  ingressClassName: nginx\n  tls:\n    - hosts:\n        - rocket-server.local\n      secretName: rocket-tls\n  rules:\n    - host: rocket-server.local\n      http:\n        paths:\n          - path: /\n            pathType: Prefix\n            backend:\n              service:\n                name: rocket-server\n                port:\n                  number: 80\nNote: The ingress controller in this cluster is Traefik, running its Kubernetes Ingress NGINX provider. It serves the nginx IngressClass and understands the nginx.ingress.kubernetes.io/* annotations, so the Ingress above is the same one you would write for ingress-nginx.\nOnce that is done, check the IP address under the EXTERNAL-IP header of the traefik service:\n\n\nkubectl get svc -n traefik\n\n\n\n\nNAME      TYPE       CLUSTER-IP     EXTERNAL-IP    PORT(S)\ntraefik   NodePort   10.104.11.7    192.18.234.3   80:31080/TCP,443:31443/TCP\nNote: The same IP also appears under the ADDRESS column of kubectl get ingress -n space once the controller has picked up the ingress resource.\nThen add this IP to the /etc/hosts file:\n\n\necho "<INGRESS-IP> rocket-server.local" | sudo tee -a /etc/hosts\nFinally you can check the working:\n\n\ncurl -k https://rocket-server.local\nYou should see the nginx welcome page.',
        checks:
          'Is the ingress resource correctly created?\nHas the ingress TLS secret been attached?\nDoes the ingress route to the correct path and port?\nDoes /etc/hosts map rocket-server.local to the Ingress controller IP?\nIs curl working for the HTTPS connection via the ingress?',
        guide: {
          title: 'Ingress TLS',
          url: 'https://kubernetes.io/docs/concepts/services-networking/ingress/#tls',
          keywords:
            'Ingress TLS; ingressClassName; kubectl create ingress; rewrite-target; ssl-redirect',
          cli: 'kubectl create ingress --help\nkubectl explain ingress.spec.tls\nkubectl get svc -n traefik\nkubectl get svc -n space',
          tip: 'Dùng Service port, không phải targetPort. Đề 1 dùng CLUSTER-IP, đề 2/3 dùng EXTERNAL-IP thực tế (có thể là spec.externalIPs). Nếu test NodePort dùng IP node và curl --resolve để đúng SNI. Annotation redirect không tự bật TLS.',
          memorize:
            '--rule="HOST/=SERVICE:PORT,tls=SECRET"; secret cùng namespace; pathType Prefix.',
          status: 'Được phép',
          extra: [
            [
              'NGINX annotations',
              'https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/annotations/',
              'Được phép',
            ],
          ],
          topic: 'ing',
          specific:
            'Nguồn là NodePort với spec.externalIPs, không nhất thiết là status.loadBalancer.ingress. Đọc EXTERNAL-IP từ kubectl get svc.',
        },
      },
      {
        n: 10,
        topics: ['Seccomp', 'Pod hardening'],
        weight: '4/100',
        task: "Create a new pod called audit-nginx in the default namespace using the nginx image. Secure the syscalls that this pod can use by using the audit.json seccomp profile in the pod's security context.\nThe audit.json file is located in the /root/CKS directory.\nBefore creating the pod, move the file to the profiles directory inside the default seccomp directory.",
        solution:
          'Copy the audit.json seccomp profile to /var/lib/kubelet/seccomp/profiles on the controlplane node:\n\n\ncontrolplane$ mv /root/CKS/audit.json /var/lib/kubelet/seccomp/profiles\nNext, create the pod using the below YAML file:\n\n\napiVersion: v1\nkind: Pod\nmetadata:\n  labels:\n    run: nginx\n  name: audit-nginx\nspec:\n  securityContext:\n    seccompProfile:\n      type: Localhost\n      localhostProfile: profiles/audit.json\n  containers:\n  - image: nginx\n    name: nginx',
        checks:
          'Does audit-nginx use the right image?\nIs the pod running?\nDoes the pod use the correct seccomp profile?',
        guide: {
          title: 'Seccomp',
          url: 'https://kubernetes.io/docs/tutorials/security/seccomp/',
          keywords:
            'Restrict syscalls Seccomp; localhostProfile; SCMP_ACT_ERRNO',
          cli: 'kubectl explain pod.spec.securityContext.seccompProfile\nls /var/lib/kubelet/seccomp/profiles\njq . /root/CKS/audit.json',
          tip: 'mkdir -p profiles trước khi mv. Profile phải tồn tại trên node chạy Pod. SCMP_ACT_LOG chỉ log, không chặn. Với custom profile defaultAction ALLOW + ERRNO theo đúng đề.',
          memorize:
            '/var/lib/kubelet/seccomp; Localhost; profiles/audit.json (relative path).',
          status: 'Được phép',
          extra: [],
          topic: 'seccomp',
        },
      },
      {
        n: 11,
        topics: ['SBOM / SPDX', 'Supply Chain Security'],
        weight: '7/100',
        task: "A deployment named fruits in the namespace salad has three containers:\napple\nbanana, and\nkiwi\nOne of these containers has the package curl installed. Identify which container has that package from the running containers, and create an SBOM SPDX for the container's image.\nUse the tarball archive of that particular image stored under /root/ImageTarballs directory for generating the SPDX JSON. The archives have names matching their images.\nSave the output in ~/bugged-fruit.spdx. Save the container name in ~/bugged-container.txt.\nNote: bom and all its required dependencies are already installed.",
        solution:
          'First check the deployment running in the salad namespace:\n\n\nkubectl get deployments -n salad\nThen, run the following commands in succession to fetch the container name in the text file:\n\n\nkubectl exec -n salad fruits-<string> -c apple -- apk info | grep curl && echo apple > ~/bugged-container.txt\nDo the same for kiwi and banana as well.\nDetermine the image name used in that container by describing the pod and checking the Containers section in the output:\n\n\nk describe pod fruits-54665c68db-mcwg9 -n salad\nYour pod name could be different.\nOnce you have determined the image name, navigate to the /root/ImageTarballs/ directory and identify the tarball of that image by its name.\nThen run the following command to generate the SPDX JSON:\n\n\nbom generate --image-archive /root/ImageTarballs/<image_name>.tar --format json --output ~/bugged-fruit.spdx\nReplace the <image_name> with the actual name of the tar file.',
        checks:
          'Is SPDX JSON SBOM for the image with curl installed, stored at ~/bugged-fruit.spdx?\nIs the container name stored in ~/bugged-container.txt?',
        guide: {
          title: 'SBOM / BOM',
          url: 'https://kubernetes-sigs.github.io/bom/cli-reference/',
          keywords: 'bom generate image-archive format output',
          cli: 'bom generate --help | grep -E "archive|format|output"\nkubectl get pods -n salad\nkubectl exec -n salad POD -c apple -- apk info -e curl',
          tip: 'Dùng apk info -e curl để không nhầm libcurl. Xác định image từ Pod, không lấy tên container làm tên archive. Kiểm tra jq .spdxVersion.',
          memorize:
            'bom generate --image-archive FILE --format json --output FILE; -c container.',
          status: 'Được phép',
          extra: [],
          topic: 'bom',
        },
      },
      {
        n: 12,
        topics: ['Audit Policy', 'API server hardening'],
        weight: '12/100',
        task: 'Enable auditing on this cluster using a basic policy file located at /etc/kubernetes/cluster-policy.yaml.\nConfigure the logs to be stored at /var/log/cluster-audit.log and retained for 10 days. The maximum size should be 10MB, and up to 3 files should be kept at a time.\nAfter enabling auditing on the cluster, replace the existing rules in the policy file so that it tracks the following:\nDelete activity on secrets in the kube-system namespace at the Metadata level\nChanges (create, update, patch, delete) to deployments in the default namespace at the Request level\nAll other requests at the Metadata level\nEnsure that the updated policy file is applied and in effect.\nNote: A copy of the kube-apiserver.yaml is available in ~/ so you can revert if the configuration goes wrong. Ensure that the kube-apiserver is working correctly, as it will be required for grading the exam.',
        solution:
          'First complete the /etc/kubernetes/cluster-policy.yaml:\n\n\napiVersion: audit.k8s.io/v1\nkind: Policy\nomitStages:\n  - "RequestReceived"\nrules:\n  - level: Metadata\n    verbs: ["delete"]\n    resources:\n      - group: ""\n        resources: ["secrets"]\n    namespaces: ["kube-system"]\n  - level: Request\n    verbs: ["create", "update", "patch", "delete"]\n    resources:\n      - group: "apps"\n        resources: ["deployments"]\n    namespaces: ["default"]\n  - level: Metadata\nThen add/modify the properties in the vi /etc/kubernetes/manifests/kube-apiserver.yaml file. First add these flags:\n\n\n- --audit-policy-file=/etc/kubernetes/cluster-policy.yaml\n- --audit-log-path=/var/log/cluster-audit.log\n- --audit-log-maxage=10\n- --audit-log-maxbackup=3\n- --audit-log-maxsize=10\nUnder volumes section in the same file, add the following:\n\n\n- hostPath:\n    path: /etc/kubernetes/cluster-policy.yaml\n    type: File\n  name: audit-policy\n- hostPath:\n    path: /var/log\n    type: Directory\n  name: varlog\nNote: If you mount the log file itself instead of /var/log, use type: FileOrCreate. Without it, the container runtime creates /var/log/cluster-audit.log as a directory and the kube-apiserver fails to start.\nUnder volumeMounts section in the same file, add the following as well:\n\n\n- mountPath: /etc/kubernetes/cluster-policy.yaml\n  name: audit-policy\n  readOnly: true\n- mountPath: /var/log\n  name: varlog\nSave and exit the file. Then run the following command to check the status of the api server and other components:\n\n\nkubectl get pods -n kube-system\nWait till all components come up in a running state.\nFinally, check the status of the log file:\n\n\nls -l /var/log/cluster-audit.log\nThe file should be automatically created and should now start storing logs.',
        checks:
          'Does /var/log/cluster-audit.log exist with the logs written to it?\nDoes auditing follow the mentioned parameters as specified in the question?\nIs the delete activity on secrets tracked at the Metadata level in the kube-system namespace?\nIs the edit activity on deployments tracked at the Request level in the default namespace?',
        guide: {
          title: 'API server Auditing',
          url: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/',
          keywords:
            'Auditing; Audit policy; audit-log-maxbackup; audit-policy-file',
          cli: 'grep -n audit /etc/kubernetes/manifests/kube-apiserver.yaml\ncrictl ps -a --name kube-apiserver\ncrictl logs CONTAINER_ID\nkubectl get --raw=/readyz',
          tip: 'Backup ngoài manifests; viết policy trước; mount policy readOnly và cả /var/log để rotate. Rule đầu tiên match. Policy không hot reload; restart API nếu chỉnh sau. maxbackup=3 là 3 backup + file active.',
          memorize:
            'audit.k8s.io/v1; levels None/Metadata/Request/RequestResponse; group apps; 5 audit flags.',
          status: 'Được phép',
          extra: [
            [
              'API server flags',
              'https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/',
              'Được phép',
            ],
          ],
          topic: 'audit',
        },
      },
      {
        n: 13,
        topics: ['AppArmor', 'Pod hardening', 'ServiceAccount', 'RBAC'],
        weight: '7/100',
        task: 'A pod has been created in the omni namespace, but it has a couple of issues.\nThe pod has been created with more permissions than it needs.\nIt allows read access in the /usr/share/nginx/html/internal directory, opening the internal site to be accessed publicly.\nTo verify this, click the Site button (above the terminal) and add /internal/ to the end of the URL.\nUse the below recommendations to fix this:\nUse the AppArmor profile defined in /etc/apparmor.d/frontend to restrict the internal site. Load it on the node first, and check the profile name inside the file.\nSeveral service accounts exist in the omni namespace. Apply the principle of least privilege to select the service account with the minimum privileges (excluding the default service account).\nRecreate the pod with the correct service account, and then delete the other unused service accounts in the omni namespace (excluding the default service account).\nYou can recreate the pod, but do not create a new service account and do not use the default service account.',
        solution:
          "References:\nAppArmor official documentation\nOn the controlplane node, load the AppArmor profile:\n\n\nroot@controlplane:~# apparmor_parser -q /etc/apparmor.d/frontend\nThe profile name used by this file is restricted-frontend (open the /etc/apparmor.d/frontend file to check).\nTo verify that the profile was successfully loaded, use the aa-status command:\n\n\nroot@controlplane:~# aa-status | grep restricted-frontend\n   restricted-frontend\nThe pod should only use the service account called frontend-default as it has the least privileges of all the service accounts in the omni namespace (excluding default)\nThe other service accounts, fe and frontend have additional permissions (check the roles and rolebindings associated with these accounts)\nUse the below YAML File to re-create the frontend-site pod:\n\n\napiVersion: v1\nkind: Pod\nmetadata:\n  labels:\n    run: nginx\n  name: frontend-site\n  namespace: omni\nspec:\n  securityContext:\n    appArmorProfile:  #added\n      type: Localhost  #added\n      localhostProfile: restricted-frontend #added\n  serviceAccountName: frontend-default #Use the service account with least privileges\n  containers:\n  - image: nginx:alpine\n    name: nginx\n    volumeMounts:\n    - mountPath: /usr/share/nginx/html\n      name: test-volume\n  volumes:\n  - name: test-volume\n    hostPath:\n       path: /data/pages\n       type: Directory\nYou can observe that we also added the apparmor profile specifications under spec.securityContext.\nNext, Delete the unused service accounts in the 'omni' namespace.\n\n\ncontrolplane$ kubectl -n omni delete sa frontend\ncontrolplane$ kubectl -n omni delete sa fe",
        checks:
          'Is the correct service account used?\nAre the obsolete service accounts deleted?\nIs the internal-site restricted?\nIs the pod running?',
        guide: {
          title: 'AppArmor',
          url: 'https://kubernetes.io/docs/tutorials/security/apparmor/',
          keywords: 'AppArmor; appArmorProfile; Localhost',
          cli: 'aa-status\napparmor_parser --help\nman apparmor_parser\nkubectl explain pod.spec.securityContext.appArmorProfile',
          tip: 'Tên profile trong file khác tên file. Load trên node chạy Pod, kiểm tra enforce và /proc/1/attr/current. Nếu sửa SA, kiểm tra RBAC rồi recreate; không xóa SA đang được workload khác dùng.',
          memorize:
            'apparmor_parser -r FILE; aa-enforce FILE; type: Localhost; localhostProfile là tên profile.',
          status: 'Được phép',
          extra: [],
          topic: 'aa',
        },
      },
      {
        n: 14,
        topics: ['Istio mTLS'],
        weight: '7/100',
        task: 'The namespace encrypted has two applications, alpha and beta.\nSince these applications handle critical communications, enforce strict mTLS using Istio in the encrypted namespace.\nMake sure that the workloads have the istio sidecar injected.\nNote: istio and istioctl have already been installed for you.',
        solution:
          'First enable istio sidecar injection in the namespace:\n\n\nkubectl label namespace encrypted istio-injection=enabled --overwrite\nThen, restart the deployments:\n\n\nkubectl rollout restart deployment alpha -n encrypted\nkubectl rollout restart deployment beta -n encrypted\nApply PeerAuthentication policy for STRICT mTLS:\n\n\ncat <<EOF | kubectl apply -f -\napiVersion: security.istio.io/v1\nkind: PeerAuthentication\nmetadata:\n  name: default\n  namespace: encrypted\nspec:\n  mtls:\n    mode: STRICT\nEOF\nThen, check for sidecar injection:\n\n\nk describe pod -n encrypted alpha-6dc74c94df-8qwfj\nYou should see two containers running as part of the deployment alpha and beta pods now.\nVerify peer authentication:\n\n\nkubectl get peerauthentication -n encrypted\nYou should see a resource named default.',
        checks:
          'Has the istio-proxy sidecar been injected for the alpha deployment?\nHas the istio-proxy sidecar been injected for the beta deployment?\nHas the STRICT mTLS policy been applied?',
        guide: {
          title: 'Istio mTLS',
          url: 'https://istio.io/latest/docs/reference/config/security/peer_authentication/',
          keywords:
            'PeerAuthentication STRICT; sidecar injection; auto mTLS',
          cli: 'kubectl api-resources | grep peerauthentication\nkubectl explain peerauthentication.spec.mtls\nistioctl --help\nistioctl proxy-status',
          tip: 'Label namespace rồi restart Deployments. Namespace-wide PeerAuthentication không cần selector. Kiểm tra version CRD, revision labels và sidecar overrides.',
          memorize:
            'istio-injection=enabled; PeerAuthentication mode STRICT; security.istio.io/v1 hoặc v1beta1 tùy CRD.',
          status: 'Được phép',
          extra: [
            [
              'Sidecar injection',
              'https://istio.io/latest/docs/setup/additional-setup/sidecar-injection/',
              'Được phép',
            ],
          ],
          topic: 'istio',
        },
      },
      {
        n: 15,
        topics: ['TLS Secret', 'Kubernetes Secrets', 'Secret Volume'],
        weight: '2/100',
        task: 'In the namespace code, create a TLS secret code-secret with the following certificate and key provided:\ncert: /root/custom-cert.crt\nkey: /root/custom-key.key\nAttach that secret as a volume named secret-volume in the deployment code-server, mounted at any path in the container (e.g. /etc/code/tls).',
        solution:
          'First create the TLS secret:\n\n\nkubectl create secret tls code-secret \\\n  --cert=/root/custom-cert.crt \\\n  --key=/root/custom-key.key \\\n  -n code\nThen edit the deployment to mount the secret:\n\n\nkubectl edit deployment code-server -n code\nUnder the spec.template.spec section, add:\n\n\nvolumes:\n- name: secret-volume\n  secret:\n    secretName: code-secret\nUnder the spec.template.spec.containers section, add the volume mount then:\n\n\nvolumeMounts:\n- name: secret-volume\n  mountPath: /etc/code/tls\n  readOnly: true\nSave and exit the deployment.',
        checks:
          'Is the code-secret secret created in the namespace code with the mentioned specs?\nIs the secret mounted as a volume on the container in the deployment code-server?',
        guide: {
          title: 'TLS Secret',
          url: 'https://kubernetes.io/docs/concepts/configuration/secret/#tls-secrets',
          keywords:
            'TLS Secrets; kubectl create secret tls; secret volume defaultMode',
          cli: 'kubectl create secret tls --help\nkubectl explain pod.spec.volumes.secret\nopenssl x509 -help',
          tip: 'tls.crt/tls.key tự tạo. Mount không tự bật HTTPS. defaultMode: 0400 (YAML) là 256 decimal; root-owned 0400 có thể không đọc được bởi non-root UID, kiểm tra yêu cầu và quyền thực tế.',
          memorize:
            'kubectl create secret tls NAME --cert=FILE --key=FILE -n NS; secretName; readOnly.',
          status: 'Được phép',
          extra: [],
          topic: 'tls',
        },
      },
    ],
  },
  {
    name: 'Mock test 3',
    domainQuestions: {
      'cluster-setup': [10],
      'cluster-hardening': [3, 8, 12, 13],
      'system-hardening': [1, 4, 6],
      'microservice-vulnerabilities': [7, 11],
      'supply-chain': [2, 9, 15],
      'runtime-security': [5, 14],
    },
    questions: [
      {
        n: 1,
        topics: ['Docker daemon'],
        weight: '3/100',
        task: 'You are setting up a new Kubernetes cluster and need to secure Docker as part of the cluster setup.\nEnsure that docker runs under the "root" group and that no external TCP connections are allowed to the docker daemon.\nEnsure the configuration is persistent across restarts.',
        solution:
          'Change the ownership of the docker file:\n\n\nsudo chown root:root /var/run/docker.sock\nThen add --group=root to the ExecStart of docker systemd file:\n\n\nsudo systemctl edit docker\n\n\n\n\n[Service]\nExecStart=\nExecStart=/usr/bin/dockerd --group=root\nThen reload the docker daemon:\n\n\nsudo systemctl daemon-reexec \nsudo systemctl daemon-reload \nsudo systemctl restart docker\nTo remove the TCP external connections, modify the /etc/docker/daemon.json to remove the tcp section so that the file looks like this:\n\n\n{\n  "hosts": ["unix:///var/run/docker.sock"]\n}\nThen restart docker again.',
        checks:
          'Is docker modified to run as part of the root group?\nHas the docker daemon been modified to have no external TCP connections?',
        guide: {
          title: 'Docker daemon hardening',
          url: 'https://docs.docker.com/engine/daemon/remote-access/',
          keywords: 'dockerd group hosts; systemd drop-in; unix socket',
          cli: 'dockerd --help | grep -E "group|host"\nsystemctl cat docker\nman systemctl\nss -lntp\nstat /var/run/docker.sock',
          tip: 'Tránh khai báo hosts cả daemon.json và -H trong ExecStart (Docker có thể fail). Giữ flags khác cần thiết; sửa một nơi, kiểm tra docker.socket/FD activation. Backup và kiểm tra docker info sau restart.',
          memorize:
            '--group=root; unix:///var/run/docker.sock; root:root; systemctl daemon-reload/restart.',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [],
          topic: 'docker',
        },
      },
      {
        n: 2,
        topics: ['Pod hardening', 'Kubesec', 'Static Analysis'],
        weight: '10/100',
        task: 'A pod definition file has been created at /root/CKS/simple-pod.yaml . Using the kubesec tool, generate a report for this pod definition file and fix the major issues so that the subsequent scan report no longer fails.\nOnce done, generate the final report and save it to the file /root/CKS/kubesec-report.txt.',
        solution:
          'Remove the SYS_ADMIN capability from the container for the simple-webapp-1 pod in the POD definition file and re-run the scan.\n\n\nkubesec scan /root/CKS/simple-pod.yaml > /root/CKS/kubesec-report.txt\nThe fixed report should PASS with a message like this:\n\n\n[\n  {\n    "object": "Pod/simple-webapp-1.default",\n    "valid": true,\n    "fileName": "simple-pod.yaml",\n    "message": "Passed with a score of 0 points",\n    "score": 0,\n  },\n.\n.\n.',
        checks:
          'Is the pod definition file fixed?\nIs the report generated at /root/CKS/kubesec-report.txt?',
        guide: {
          title: 'Kubesec',
          url: 'https://kubesec.io/',
          keywords: 'kubesec scan; scoring critical; SYS_ADMIN',
          cli: 'kubesec --help\nkubesec scan --help\nkubesec scan /root/CKS/simple-pod.yaml | jq ".[].scoring.critical"',
          tip: 'Nguồn chỉ yêu cầu bỏ SYS_ADMIN ở simple-webapp-1. Không cần apply Pod nếu đề chỉ sửa file. valid true không đồng nghĩa pass; score 0 có thể pass.',
          memorize:
            'kubesec scan FILE > REPORT; bỏ critical theo selector.',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [],
          topic: 'kubesec',
        },
      },
      {
        n: 3,
        topics: ['ServiceAccount token', 'ServiceAccount', 'Projected Volume'],
        weight: '3/100',
        task: 'Create a service account named bot-sa in the automated namespace. Ensure that it does not get automatically mounted to workloads.\nA workload named sweeper also exists in the same namespace. Update this deployment to use the newly created service account, and mount the service account token as a projected volume. Do not change any other fields in the deployment.',
        solution:
          'Create the ServiceAccount bot-sa without auto-mount:\n\n\napiVersion: v1\nkind: ServiceAccount\nmetadata:\n  name: bot-sa\n  namespace: automated\nautomountServiceAccountToken: false\nThen, update the existing sweeper deployment in the automated namespace to:\nUse the new bot-sa service account\nManually mount the service account token via a projected volume\nRecreate the deployment or edit it with the following definition:\n\n\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: sweeper\n  namespace: automated\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: sweeper\n  template:\n    metadata:\n      labels:\n        app: sweeper\n    spec:\n      serviceAccountName: bot-sa    # Added\n      automountServiceAccountToken: false  # Prevent auto-mount\n      containers:\n        - name: sweeper\n          image: busybox:1.36\n          command: ["sleep", "3600"]\n          volumeMounts:    # Section added\n            - name: sa-token\n              mountPath: /var/run/secrets/tokens\n              readOnly: true\n      volumes:   # Section added\n        - name: sa-token\n          projected:\n            sources:\n              - serviceAccountToken:\n                  path: bot-token\n                  expirationSeconds: 3600\n                  audience: default\nThe token is now manually mounted as a projected volume at /var/run/secrets/tokens/bot-token.',
        checks:
          "Has the service account bot-sa been created without auto-mount?\nHas the bot-sa service account been set as the deployment's service account?\nHas the bot-sa service account token been mounted to the deployment as a projected volume?\nNo default auto-mount on the Pod ?",
        guide: {
          title: 'ServiceAccount / Projected volume',
          url: 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/',
          keywords:
            'automountServiceAccountToken; serviceAccountToken projected volume',
          cli: 'kubectl explain pod.spec.automountServiceAccountToken\nkubectl explain pod.spec.volumes.projected.sources.serviceAccountToken\nkubectl create sa --help',
          tip: 'Pod-level automount ghi đè SA. Khi recreate từ live YAML, bỏ token volume tự sinh nếu không muốn mount. Nếu đề yêu cầu projected token thì khai báo thủ công; audience phải phù hợp bên nhận.',
          memorize:
            'automountServiceAccountToken: false; serviceAccountName; projected.sources.serviceAccountToken.path.',
          status: 'Được phép',
          extra: [
            [
              'Projected volumes',
              'https://kubernetes.io/docs/concepts/storage/projected-volumes/',
              'Được phép',
            ],
          ],
          topic: 'sa',
        },
      },
      {
        n: 4,
        topics: ['Seccomp', 'Pod hardening'],
        weight: '6/100',
        task: "Create a new pod called audit-nginx in the default namespace using the nginx image. Secure the syscalls that this pod can use by using the audit.json seccomp profile in the pod's security context.\nThe audit.json file is located in the /root/CKS directory. Before creating the pod, move it to the profiles directory inside the default seccomp directory.",
        solution:
          'Copy the audit.json seccomp profile to /var/lib/kubelet/seccomp/profiles on the controlplane node:\n\n\ncontrolplane$ mv /root/CKS/audit.json /var/lib/kubelet/seccomp/profiles\nNext, create the pod using the below YAML File\n\n\napiVersion: v1\nkind: Pod\nmetadata:\n  labels:\n    run: nginx\n  name: audit-nginx\nspec:\n  securityContext:\n    seccompProfile:\n      type: Localhost\n      localhostProfile: profiles/audit.json\n  containers:\n  - image: nginx\n    name: nginx',
        checks:
          'Does audit-nginx use the right image?\nIs the pod running?\nDoes the pod use the correct seccomp profile?',
        guide: {
          title: 'Seccomp',
          url: 'https://kubernetes.io/docs/tutorials/security/seccomp/',
          keywords:
            'Restrict syscalls Seccomp; localhostProfile; SCMP_ACT_ERRNO',
          cli: 'kubectl explain pod.spec.securityContext.seccompProfile\nls /var/lib/kubelet/seccomp/profiles\njq . /root/CKS/audit.json',
          tip: 'mkdir -p profiles trước khi mv. Profile phải tồn tại trên node chạy Pod. SCMP_ACT_LOG chỉ log, không chặn. Với custom profile defaultAction ALLOW + ERRNO theo đúng đề.',
          memorize:
            '/var/lib/kubelet/seccomp; Localhost; profiles/audit.json (relative path).',
          status: 'Được phép',
          extra: [],
          topic: 'seccomp',
        },
      },
      {
        n: 5,
        topics: ['Pod hardening', 'Read-Only Filesystem'],
        weight: '3/100',
        task: 'Delete all pods from the alpha namespace that are not immutable.\nNote: A pod is considered non-immutable if it uses elevated privileges or can store state inside the container.',
        solution:
          "Pod solaris is immutable as it have readOnlyRootFilesystem: true so it should not be deleted.\nPod sonata is running with privileged: true and triton doesn't define readOnlyRootFilesystem: true so both break the concept of immutability and should be deleted.",
        checks:
          'Is the non-immutable pod deleted?\nIs the immutable pod running?',
        guide: {
          title: 'SecurityContext',
          url: 'https://kubernetes.io/docs/tasks/configure-pod-container/security-context/',
          keywords:
            'Configure a Security Context; readOnlyRootFilesystem; capabilities; runAsUser',
          cli: 'kubectl explain pod.spec.securityContext\nkubectl explain pod.spec.containers.securityContext\nkubectl rollout status deploy/NAME -n NS',
          tip: 'runAsUser có thể đặt Pod/container; container override Pod. readOnlyRootFilesystem và allowPrivilegeEscalation chỉ ở container. Giữ writable mounts cần thiết, kiểm tra mọi container/init container.',
          memorize:
            'runAsUser, runAsGroup, runAsNonRoot, capabilities.drop: [ALL], allowPrivilegeEscalation: false, readOnlyRootFilesystem: true.',
          status: 'Được phép',
          extra: [],
          topic: 'sc',
          specific:
            'Theo nguồn: giữ solaris, xóa sonata và triton sau khi xác nhận cấu hình. Không xóa Pod chỉ vì thiếu một khuyến nghị khác.',
        },
      },
      {
        n: 6,
        topics: ['Service exposure'],
        weight: '9/100',
        task: 'You have an existing Kubernetes setup with the following services running:\nNamespace:\nsystem-hardening\nPods:\nnginx-internal (Accessible internally)\nnginx-external (Exposed externally via NodePort\nservice)\nServices:\nnginx-internal-service (Exposed as ClusterIP - internal-only)\nnginx-external-service (Exposed as NodePort - accessible externally)\nObjective:\nYour task is to disable or unexpose ports to minimize external access to unnecessary services.',
        solution:
          "We will change the nginx-external-service to be only accessible within the cluster by changing its service type to ClusterIP.\n\n\napiVersion: v1\nkind: Service\nmetadata:\n  name: nginx-external-service\n  namespace: system-hardening\nspec:\n  selector:\n    app: nginx-external\n  ports:\n    - name: http\n      protocol: TCP\n      port: 80\n      targetPort: 80\n    - name: https\n      protocol: TCP\n      port: 443\n      targetPort: 443\n  type: ClusterIP\nSave it as nginx-external-service-clusterip.yaml.\nApply the change:\n\n\nkubectl replace -f nginx-external-service-clusterip.yaml\nIf we don't need the internal service exposed anymore (or it's for testing purposes), we can delete it.\n\n\nkubectl -n system-hardening delete svc nginx-internal-service\nThis will stop the internal service from being available. However, you could also leave it as-is if you want to keep testing internal services.",
        checks:
          'Has the service type for nginx-external-service been changed to ClusterIP?',
        guide: {
          title: 'Service exposure',
          url: 'https://kubernetes.io/docs/concepts/services-networking/service/',
          keywords: 'Service type ClusterIP NodePort; nodePort',
          cli: 'kubectl explain service.spec.type\nkubectl edit svc NAME -n NS\nkubectl get svc -A',
          tip: 'Chuyển NodePort thành ClusterIP và bỏ nodePort nếu cần; không xóa internal service đang cần dùng.',
          memorize:
            'type: ClusterIP; kiểm tra externalIPs và LoadBalancer nếu còn.',
          status: 'Được phép',
          extra: [],
          topic: 'service',
        },
      },
      {
        n: 7,
        topics: ['Pod Security Standards', 'Pod hardening', 'Seccomp'],
        weight: '7/100',
        task: 'A deployment named web-server is running in namespace restricted.\nIdentify why the deployment is not in a running state, and then fix the issue so that it is in a running state.',
        solution:
          'First check the status of the web-server deployment:\n\n\nkubectl get deployments.apps -n restricted\nYou should see the READY column showing 0/1 which means the pod is not running.\nThen run the following command:\n\n\nkubectl describe deployments.apps web-server -n restricted\nIn the output, check the Conditions section:\n\n\nConditions:\n  Type             Status  Reason\n  ----             ------  ------\n  Progressing      True    NewReplicaSetCreated\n  Available        False   MinimumReplicasUnavailable\n  ReplicaFailure   True    FailedCreate\nThis shows that the replica creation failed. Lets find out the reason why:\n\n\nkubectl describe replicaset -n restricted\nThe Events section will provide the exact error cause:\n\n\n Warning  FailedCreate  25s (x6 over 105s)  replicaset-controller  (combined from similar events): Error creating: pods "web-server-7d8b84ccc8-9ppsm" is forbidden: violates PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "nginx" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "nginx" must set securityContext.capabilities.drop=["ALL"]), runAsNonRoot != true (pod or container "nginx" must set securityContext.runAsNonRoot=true), runAsUser=0 (container "nginx" must not set runAsUser=0), seccompProfile (pod or container "nginx" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")\nThis confirms the pod was blocked by Pod Security Admission (PSA) because it doesn\'t meet the restricted security policy.\nNow, check that the namespace is labeled to enforce the restricted policy:\n\n\nkubectl get namespace restricted --show-labels\nYou should see this label present: pod-security.kubernetes.io/enforce=restricted which means kubernetes is actively enforcing restricted-level pod Security in this namespace.\nAccording to the Events section of the replicaset, we need to make some changes in our deployment\'s securityContext section. Open the deployment file to edit:\n\n\nkubectl edit deployment web-server -n restricted\nEnter insert mode by typing i and change the securityContext section under spec.containers as follows:\n\n\nsecurityContext:\n    allowPrivilegeEscalation: false\n    capabilities:\n      drop:\n      - ALL\n    runAsNonRoot: true\n    seccompProfile:\n      type: RuntimeDefault\nAlso, remove runAsUser: 0 and then press Esc followed by :wq!. This will save the changes.\nYou should then see the pod in a running state:\n\n\nkubectl get pods -n restricted \nNAME                          READY   STATUS    RESTARTS   AGE\nweb-server-55549f978f-lgp8w   1/1     Running   0          5m',
        checks:
          'Has the deployment been fixed, and is the pod in a running state?',
        guide: {
          title: 'Pod Security Admission',
          url: 'https://kubernetes.io/docs/concepts/security/pod-security-standards/',
          keywords:
            'Pod Security Standards restricted; enforce baseline; Pod Security Admission',
          cli: 'kubectl describe rs -n NAMESPACE\nkubectl get ns --show-labels\nkubectl explain pod.spec.containers.securityContext',
          tip: 'PSA không xóa Pod cũ. Nếu yêu cầu Pod chạy, sửa template theo FailedCreate; nếu yêu cầu từ chối, label rồi xóa Pod, không xóa RS. runAsNonRoot không tự chọn UID; kiểm tra image nếu vẫn lỗi.',
          memorize:
            'restricted: runAsNonRoot, seccomp RuntimeDefault, drop ALL, allowPrivilegeEscalation false; baseline cấm hostPath.',
          status: 'Được phép',
          extra: [
            [
              'Namespace labels',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/',
              'Được phép',
            ],
            [
              'Cluster defaults',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-admission-controller/',
              'Được phép',
            ],
          ],
          topic: 'psa',
        },
      },
      {
        n: 8,
        topics: ['Kubelet hardening', 'Kubeconfig', 'RBAC'],
        weight: '5/100',
        task: 'Configure the kubelet on the cluster2-controlplane node to disallow anonymous authentication.\nThe admin kubeconfig file for this cluster is located at:\n/root/custom-config/admin.conf\nAdditionally, utilize this kubeconfig file to delete the role custom-role in namespace delta.\nEnsure that, from the node, the cluster cannot be accessed with kubectl unless the --kubeconfig=/root/custom-config/admin.conf flag is explicitly provided.',
        solution:
          'First ssh to cluster2-controlplane cluster:\n\n\nssh cluster2-controlplane\nThen. open the kubelet config file to edit:\n\n\nsudo nano /var/lib/kubelet/config.yaml\nand change the authentication.anonymous.enabled to false:\n\n\nauthentication:\n  anonymous:\n    enabled: false\nand authorization.mode to Webhook:\n\n\nauthorization:\n  mode: Webhook\nSave and exit the file and then restart the kubelet:\n\n\nsudo systemctl restart kubelet\nTo make the cluster info inaccessible without the kubeconfig flag:\n\n\nmv ~/.kube/config ~/.kube/config.bak\nunset KUBECONFIG\nThe kubernetes commands should then not work without using --kubeconfig=/root/custom-config/admin.conf.\nNow delete the custom-role using this kubeconfig file:\n\n\nkubectl delete role custom-role -n delta --kubeconfig=/root/custom-config/admin.conf',
        checks:
          'Has anonymous auth been disabled on the kubelet?\nIs the cluster not accessible without passing the --kubeconfig flag with kubectl?\nHas the custom-role been deleted?',
        guide: {
          title: 'Kubelet auth',
          url: 'https://kubernetes.io/docs/reference/access-authn-authz/kubelet-authn-authz/',
          keywords:
            'Kubelet authentication authorization; anonymous enabled; Webhook',
          cli: 'systemctl cat kubelet\nkubectl config --help\ncurl -k -i https://localhost:10250/metrics\njournalctl -u kubelet -n 50',
          tip: 'Đúng SSH host; giữ cấu hình auth webhook khác; restart kubelet. Nếu đề yêu cầu explicit kubeconfig, kiểm tra env KUBECONFIG và ~/.kube/config, không xóa admin.conf.',
          memorize:
            'authentication.anonymous.enabled: false; authorization.mode: Webhook; --kubeconfig=FILE.',
          status: 'Được phép',
          extra: [],
          topic: 'kubelet',
        },
      },
      {
        n: 9,
        topics: ['SBOM / SPDX', 'Supply Chain Security'],
        weight: '10/100',
        task: "A deployment named fruits in the namespace salad has three containers:\napple\nbanana, and\nkiwi\nOne of these containers has the package curl installed. Identify which container has that package from the running containers, and create an SBOM SPDX for the container's image.\nUse the tarball archive of that particular image stored under /root/ImageTarballs directory for generating the SPDX JSON. The archives have names matching their images.\nSave the output in ~/bugged-fruit.spdx. Save the container name in ~/bugged-container.txt.\nNote: bom and all its required dependencies have already been installed.",
        solution:
          'First check the deployment running in the salad namespace:\n\n\nkubectl get deployments -n salad\nThen, run the following commands in succession to fetch the container name in the text file:\n\n\nkubectl exec -n salad fruits-<string> -c apple -- apk info | grep curl && echo apple > ~/bugged-container.txt\nReplace with the actual random string in your pod name.\nDo the same for kiwi and banana as well.\nDetermine the image name used in that container by describing the pod and checking the Containers section in the output:\n\n\nk describe pod fruits-54665c68db-mcwg9 -n salad\nYour pod name could be different.\nOnce you have determined the image name, navigate to the /root/ImageTarballs/ directory and identify the tarball of that image by its name.\nThen run the following command to generate the SPDX JSON:\n\n\nbom generate --image-archive /root/ImageTarballs/<image_name>.tar --format json --output ~/bugged-fruit.spdx\nReplace the <image_name> with the actual name of the tar file.',
        checks:
          'Is the SPDX JSON SBOM format for the image with curl installed stored at ~/bugged-fruit.spdx?\nIs the container name stored in ~/bugged-container.txt?',
        guide: {
          title: 'SBOM / BOM',
          url: 'https://kubernetes-sigs.github.io/bom/cli-reference/',
          keywords: 'bom generate image-archive format output',
          cli: 'bom generate --help | grep -E "archive|format|output"\nkubectl get pods -n salad\nkubectl exec -n salad POD -c apple -- apk info -e curl',
          tip: 'Dùng apk info -e curl để không nhầm libcurl. Xác định image từ Pod, không lấy tên container làm tên archive. Kiểm tra jq .spdxVersion.',
          memorize:
            'bom generate --image-archive FILE --format json --output FILE; -c container.',
          status: 'Được phép',
          extra: [],
          topic: 'bom',
        },
      },
      {
        n: 10,
        topics: ['Ingress', 'TLS Secret', 'Traefik'],
        weight: '2/100',
        task: 'In the space namespace, a deployment rocket-server is exposed by a service of the same name.\nCreate an ingress resource named rocket-ingress to load balance the incoming traffic to the workload on path /.\nUse the hostname rocket-server.local for the Ingress rules.\nUtilize the TLS certificate stored in the secret rocket-tls in the space namespace to enable TLS traffic on that ingress resource.\nMake sure to add the IP of the ingress controller (Traefik) matching the rocket-server.local DNS to the /etc/hosts file. You will find it under the EXTERNAL-IP column of kubectl get svc -n traefik. The nginx IngressClass is served by Traefik.',
        solution:
          'Run the command:\n\n\nk describe deployment rocket-server -n space\nand check the Port field under Pod Template -> Containers.\nThen create and apply the following ingress yaml file:\n\n\napiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata:\n  name: rocket-ingress\n  namespace: space\n  annotations:\n    nginx.ingress.kubernetes.io/ssl-redirect: "true"\nspec:\n  ingressClassName: nginx\n  tls:\n    - hosts:\n        - rocket-server.local\n      secretName: rocket-tls\n  rules:\n    - host: rocket-server.local\n      http:\n        paths:\n          - path: /\n            pathType: Prefix\n            backend:\n              service:\n                name: rocket-server\n                port:\n                  number: 80\nNote: The ingress controller in this cluster is Traefik, running its Kubernetes Ingress NGINX provider. It serves the nginx IngressClass and understands the nginx.ingress.kubernetes.io/* annotations, so the Ingress above is the same one you would write for ingress-nginx.\nOnce that is done, check the IP address under the EXTERNAL-IP header of the traefik service:\n\n\nkubectl get svc -n traefik\n\n\n\n\nNAME      TYPE       CLUSTER-IP     EXTERNAL-IP    PORT(S)\ntraefik   NodePort   10.104.11.7    192.18.234.3   80:31080/TCP,443:31443/TCP\nNote: The same IP also appears under the ADDRESS column of kubectl get ingress -n space once the controller has picked up the ingress resource.\nThen add this IP to the /etc/hosts file:\n\n\necho "<INGRESS-IP> rocket-server.local" | sudo tee -a /etc/hosts\nFinally you can check the working:\n\n\ncurl -k https://rocket-server.local\nYou should see the nginx welcome page.',
        checks:
          'Is the ingress resource correctly created?\nHas the ingress TLS secret been attached?\nDoes the ingress route to the correct path and port?\nIs curl working for the HTTPS connection via the ingress?',
        guide: {
          title: 'Ingress TLS',
          url: 'https://kubernetes.io/docs/concepts/services-networking/ingress/#tls',
          keywords:
            'Ingress TLS; ingressClassName; kubectl create ingress; rewrite-target; ssl-redirect',
          cli: 'kubectl create ingress --help\nkubectl explain ingress.spec.tls\nkubectl get svc -n traefik\nkubectl get svc -n space',
          tip: 'Dùng Service port, không phải targetPort. Đề 1 dùng CLUSTER-IP, đề 2/3 dùng EXTERNAL-IP thực tế (có thể là spec.externalIPs). Nếu test NodePort dùng IP node và curl --resolve để đúng SNI. Annotation redirect không tự bật TLS.',
          memorize:
            '--rule="HOST/=SERVICE:PORT,tls=SECRET"; secret cùng namespace; pathType Prefix.',
          status: 'Được phép',
          extra: [
            [
              'NGINX annotations',
              'https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/annotations/',
              'Được phép',
            ],
          ],
          topic: 'ing',
        },
      },
      {
        n: 11,
        topics: ['TLS Secret', 'Kubernetes Secrets', 'Secret Volume'],
        weight: '4/100',
        task: 'In the namespace code, create a TLS secret code-secret using the following certificate and key:\ncert: /root/custom-cert.crt\nkey: /root/custom-key.key\nAttach this secret as a volume named secret-volume in the deployment code-server.',
        solution:
          'First create the TLS secret:\n\n\nkubectl create secret tls code-secret \\\n  --cert=/root/custom-cert.crt \\\n  --key=/root/custom-key.key \\\n  -n code\nThen edit the deployment to mount the secret:\n\n\nkubectl edit deployment code-server -n code\nUnder the spec.template.spec section, add:\n\n\nvolumes:\n  - name: secret-volume\n    secret:\n      secretName: code-secret\nUnder the spec.template.spec.containers section, add the volume mount then:\n\n\nvolumeMounts:\n  - name: secret-volume\n    mountPath: /etc/code/tls\n    readOnly: true\nSave and exit the deployment.',
        checks:
          'Is the code-secret secret created in the namespace code with the mentioned specs?\nIs the secret mounted as a volume on the container in the deployment code-server?',
        guide: {
          title: 'TLS Secret',
          url: 'https://kubernetes.io/docs/concepts/configuration/secret/#tls-secrets',
          keywords:
            'TLS Secrets; kubectl create secret tls; secret volume defaultMode',
          cli: 'kubectl create secret tls --help\nkubectl explain pod.spec.volumes.secret\nopenssl x509 -help',
          tip: 'tls.crt/tls.key tự tạo. Mount không tự bật HTTPS. defaultMode: 0400 (YAML) là 256 decimal; root-owned 0400 có thể không đọc được bởi non-root UID, kiểm tra yêu cầu và quyền thực tế.',
          memorize:
            'kubectl create secret tls NAME --cert=FILE --key=FILE -n NS; secretName; readOnly.',
          status: 'Được phép',
          extra: [],
          topic: 'tls',
        },
      },
      {
        n: 12,
        topics: ['RBAC', 'RoleBinding'],
        weight: '4/100',
        task: "jacob is a developer who needs access to work on the dev-a, dev-b and dev-z namespace. He should have the ability to carry out any operation on any pod in dev-a and dev-b namespaces.\nHowever, on the dev-z namespace, he should only have the following permissions:\nget, list, and watch pods\nget and list configmaps\nNo access at all to secrets\nThe current setup is too permissive and does not meet the above condition. Update the permissions to secure jacob's access in the cluster. You may re-create objects, but ensure that the resource names remain unchanged.",
        solution:
          'The role called dev-user-access has been created for all three namespaces: dev-a, dev-b and dev-z. However, the role in the dev-z namespace grants jacob access to all operation on all pods. To fix this, delete and re-create the role using the following YAML:\n\n\napiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata:\n    name: dev-user-access\n    namespace: dev-z\nrules:\n  - apiGroups: [""]\n    resources: ["pods"]\n    verbs: ["get", "list", "watch"]\n  - apiGroups: [""]\n    resources: ["configmaps"]\n    verbs: ["get", "list"]',
        checks:
          'Does jacob have unrestricted access to all pods in dev-a?\nDoes jacob have unrestricted access to all pods in dev-b?\nCan jacob only list, get, and watch pods in dev-z?\nCan jacob only list and get configmaps in dev-z?\nDoes jacob have no access to secrets in dev-z?',
        guide: {
          title: 'RBAC',
          url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
          keywords:
            'Using RBAC Authorization; RoleBinding; kubectl auth can-i',
          cli: 'kubectl auth can-i --help\nkubectl create role --help\nkubectl create rolebinding --help\nkubectl get rolebinding -A -o wide\nkubectl get clusterrolebinding -o wide',
          tip: 'RBAC additive, không có deny; kiểm tra group bindings. roleRef immutable; rules sửa được. pods không bao gồm pods/exec. Quyền tạo binding không tự cho phép bind cluster-admin nếu thiếu bind hoặc quyền tương ứng.',
          memorize:
            'apiGroups: [""] cho pods/secrets/configmaps; --as=USER; --as=system:serviceaccount:NS:SA.',
          status: 'Được phép',
          extra: [],
          topic: 'rbac',
          specific:
            'Jacob: dev-z pods get/list/watch, configmaps get/list, secrets không cấp. Khác Martin ở đề 1/2.',
        },
      },
      {
        n: 13,
        topics: ['Kubeadm upgrade'],
        weight: '8/100',
        task: 'The administrator has partially upgraded cluster1.\nComplete the upgrade process by updating the worker node to the latest installed version available among the nodes.',
        solution:
          "First run the following command from the controlplane node:\n\n\nkubectl get nodes\nYou should get an output like below, indicating that the worker node node02 is at an earlier version of kubernetes:\n\n\nNAME                    STATUS   ROLES           AGE   VERSION\ncluster1-controlplane   Ready    control-plane   49m   v1.37.0\nnode02                  Ready    worker          29m   v1.36.0\nSSH into the node02 node:\n\n\nssh node02\nUse any text editor you prefer to open the file that defines the Kubernetes apt repository.\n\n\nvim /etc/apt/sources.list.d/kubernetes.list\nUpdate the version in the URL to the next available minor release, i.e v1.37.\n\n\ndeb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/v1.37/deb/ /\nAfter making changes, save the file and exit from your text editor. Proceed with the next instruction.\n\n\necho 'y' | curl -fsSL https://pkgs.k8s.io/core:/stable:/v1.37/deb/Release.key | sudo gpg --yes --dearmor -o /etc/apt/keyrings/kubernetes-apt-keyring.gpg\n\n\nsudo apt-get update\n\n\napt-cache madison kubeadm\nMomentarily go back to cluster1-controlplane node to drain the worker node:\n\n\nkubectl drain node02 --ignore-daemonsets --delete-emptydir-data\nBased on the version information displayed by apt-cache madison, it indicates that for Kubernetes version 1.37.0, one of the available package version is 1.37.0-1.1. Therefore, to install kubeadm for Kubernetes v1.37.0, use the following command:\n\n\nsudo apt-get install -y kubeadm=1.37.0-1.1\nRun the following command to upgrade the node:\n\n\nsudo kubeadm upgrade node\nUnhold kubeadm if its on hold while upgrading or use the appropriate suggestion mentioned in the output.\nNote that the above steps can take a few minutes to complete.\nNow, unhold and then upgrade the kubelet and kubectl versions:\n\n\nsudo apt-mark unhold kubelet kubectl\nsudo apt-get install --allow-change-held-packages -y kubelet=1.37.0-1.1 kubectl=1.37.0-1.1\nOptionally hold them again:\n\n\nsudo apt-mark hold kubelet kubectl\nRun the following commands to refresh the systemd configuration and apply changes to the Kubelet service:\n\n\nsudo systemctl daemon-reload\nsudo systemctl restart kubelet\nGo back to the controlplane node again and uncordon node02:\n\n\nkubectl uncordon node02\nFinally verify the version upgrade:\n\n\nkubectl get nodes\nThis should now show both at v1.37:\n\n\nNAME                    STATUS   ROLES           AGE   VERSION\ncluster1-controlplane   Ready    control-plane   70m   v1.37.0\nnode02                  Ready    worker          50m   v1.37.0",
        checks:
          'Has the worker node been upgraded to the correct version?\nIs the worker node in a ready state?',
        guide: {
          title: 'Kubeadm upgrade',
          url: 'https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/upgrading-linux-nodes/',
          keywords:
            'Upgrading Linux nodes; kubeadm upgrade node; drain uncordon',
          cli: 'kubeadm upgrade node --help\napt-cache madison kubeadm\napt-mark showhold\nkubectl drain --help',
          tip: 'Dùng phiên bản controlplane thực tế, không copy số phiên bản ví dụ. Đổi apt repo minor nếu cần; drain rồi nâng kubeadm/kubelet/kubectl; uncordon và kiểm tra Ready.',
          memorize:
            'kubeadm upgrade node; apt-mark unhold/hold; systemctl daemon-reload/restart kubelet.',
          status: 'Được phép',
          extra: [],
          topic: 'upgrade',
        },
      },
      {
        n: 14,
        topics: ['Audit Policy', 'API server hardening'],
        weight: '20/100',
        task: 'Enable auditing on this cluster using the basic policy file available at /etc/kubernetes/cluster-policy.yaml.\nStore the logs at /var/log/cluster-audit.log and ensure they are retained for 10 days. The log size should not exceed 10MB and up to a maximum of 3 files should be kept at a time.\nAfter enabling auditing on the cluster, update the basic policy file to track the following:\nDelete activity on secrets in the kube-system namespace at the Metadata level\nChanges to deployments in the default namespace at the Request level\nAll other requests at the Metadata level\nEnsure that the updated policy is applied and in effect.\nNote: A copy of the kube-apiserver.yaml is available in ~/ so you can revert if the configuration goes wrong. Ensure that the kube-apiserver is working correctly, as it will be required for grading the exam.',
        solution:
          'First complete the /etc/kubernetes/cluster-policy.yaml:\n\n\napiVersion: audit.k8s.io/v1\nkind: Policy\nomitStages:\n  - "RequestReceived"\nrules:\n  - level: Metadata\n    verbs: ["delete"]\n    resources:\n      - group: ""\n        resources: ["secrets"]\n    namespaces: ["kube-system"]\n  - level: Request\n    verbs: ["create", "update", "patch", "delete"]\n    resources:\n      - group: "apps"\n        resources: ["deployments"]\n    namespaces: ["default"]\n  - level: Metadata\nThen add/modify the properties in the vi /etc/kubernetes/manifests/kube-apiserver.yaml file. First add these flags:\n\n\n- --audit-policy-file=/etc/kubernetes/cluster-policy.yaml\n- --audit-log-path=/var/log/cluster-audit.log\n- --audit-log-maxage=10\n- --audit-log-maxbackup=3\n- --audit-log-maxsize=10\nUnder volumes section in the same file, add the following:\n\n\n- hostPath:\n    path: /etc/kubernetes/cluster-policy.yaml\n    type: File\n  name: audit-policy\n- hostPath:\n    path: /var/log\n    type: Directory\n  name: varlog\nUnder volumeMounts section in the same file, add the following as well:\n\n\n- mountPath: /etc/kubernetes/cluster-policy.yaml\n  name: audit-policy\n  readOnly: true\n- mountPath: /var/log\n  name: varlog\nSave and exit the file. Then run the following command to check the status of the api server and other components:\n\n\nkubectl get pods -n kube-system\nWait till all components come up in a running state.\nFinally, check the status of the log file:\n\n\nls -l /var/log/cluster-audit.log\nThe file should be automatically created and should now start storing logs.',
        checks:
          'Does /var/log/cluster-audit.log exist with the logs written to it?\nDoes auditing follow the mentioned parameters as specified in the question?\nIs the delete activity on secrets tracked at the Metadata level in the kube-system namespace?\nIs the edit activity on deployments tracked at the Request level in the default namespace?',
        guide: {
          title: 'API server Auditing',
          url: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/',
          keywords:
            'Auditing; Audit policy; audit-log-maxbackup; audit-policy-file',
          cli: 'grep -n audit /etc/kubernetes/manifests/kube-apiserver.yaml\ncrictl ps -a --name kube-apiserver\ncrictl logs CONTAINER_ID\nkubectl get --raw=/readyz',
          tip: 'Backup ngoài manifests; viết policy trước; mount policy readOnly và cả /var/log để rotate. Rule đầu tiên match. Policy không hot reload; restart API nếu chỉnh sau. maxbackup=3 là 3 backup + file active.',
          memorize:
            'audit.k8s.io/v1; levels None/Metadata/Request/RequestResponse; group apps; 5 audit flags.',
          status: 'Được phép',
          extra: [
            [
              'API server flags',
              'https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/',
              'Được phép',
            ],
          ],
          topic: 'audit',
        },
      },
      {
        n: 15,
        topics: ['Admission controller / Webhook', 'ImagePolicyWebhook', 'API server hardening', 'Supply Chain Security'],
        weight: '6/100',
        task: 'We want to deploy an ImagePolicyWebhook admission controller to secure the deployments in our cluster.\nFix the error in /etc/kubernetes/pki/admission_configuration.yaml which will be used by ImagePolicyWebhook\nEnsure that the policy is set to implicit deny. If the webhook service is not reachable, the configuration should automatically reject all images.\nEnable the plugin on the API server.\nThe kubeconfig file for the existing imagepolicywebhook resources is located at /etc/kubernetes/pki/admission_kube_config.yaml',
        solution:
          'Update /etc/kubernetes/pki/admission_configuration.yaml and add the path to the kubeconfig file:\n\n\napiVersion: apiserver.config.k8s.io/v1\nkind: AdmissionConfiguration\nplugins:\n- name: ImagePolicyWebhook\n  configuration:\n    imagePolicy:\n      kubeConfigFile: /etc/kubernetes/pki/admission_kube_config.yaml\n      allowTTL: 50\n      denyTTL: 50\n      retryBackoff: 500\n      defaultAllow: false\nUpdate /etc/kubernetes/manifests/kube-apiserver.yaml as below\n\n\n   - --enable-admission-plugins=NodeRestriction,ImagePolicyWebhook\n    - --admission-control-config-file=/etc/kubernetes/pki/admission_configuration.yaml\nAPI server will automatically restart and pickup this configuration',
        checks:
          'Is the admission_configuration.yaml fixed?\nIs the deny policy implicit?\nIs the imagepolicywebhook enabled on the API server?\nIs the imagepolicywebhook config added on the API server?',
        guide: {
          title: 'ImagePolicyWebhook',
          url: 'https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/#imagepolicywebhook',
          keywords:
            'ImagePolicyWebhook; AdmissionConfiguration; defaultAllow; kubeConfigFile',
          cli: 'grep -E "admission|runtime-config" /etc/kubernetes/manifests/kube-apiserver.yaml\nkubectl run test --image=nginx:latest --dry-run=server\ncrictl ps -a --name kube-apiserver',
          tip: 'Dùng đúng đường dẫn trong container; giữ plugin cũ. defaultAllow false là fail-closed. Đáp án nguồn dùng TTL 50; kiểm tra version nếu cần runtime-config imagepolicy.k8s.io/v1alpha1=true theo docs. Test tag hợp lệ và không hợp lệ.',
          memorize:
            'apiserver.config.k8s.io/v1; imagePolicy.kubeConfigFile; defaultAllow: false; --admission-control-config-file.',
          status: 'Được phép',
          extra: [],
          topic: 'image',
        },
      },
    ],
  },
  {
    name: 'Mock 1',
    domainQuestions: {
      'cluster-setup': [2, 4, 12, 13, 16],
      'cluster-hardening': [5],
      'system-hardening': [10],
      'microservice-vulnerabilities': [3, 9, 14, 15],
      'supply-chain': [7, 8, 11],
      'runtime-security': [1, 6],
    },
    questions: [
      {
        n: 1,
        topics: ['Falco'],
        weight: '5/100',
        task: 'A pod in the crypto-monitor namespace is suspected of running crypto-mining software.\nCreate a Falco rule that detects the execution of known mining processes like xmrig, minerd, or cpuminer.\nThe rule should be added to /etc/falco/falco_rules.local.yaml with below specs:\nTrigger when any of these processes are executed: xmrig, minerd, cpuminer\nSet the priority to CRITICAL\nOutput the format: MINING_ALERT: %evt.time,%container.name,%proc.name\nTag the events with [container, crypto_mining, mitre_execution]\nMake sure the rule persists across Falco updates by adding it to the local rules file.',
        solution:
          'Crypto Mining Detection Solution\nTo set up a custom Falco rule for detecting crypto-mining processes, please follow the instructions below:\nSave the following rule to /etc/falco/falco_rules.local.yaml to ensure it persists across updates:\n\n\n  - rule: Detect Crypto Mining Processes\n     desc: Detection of known crypto mining software execution\n     condition: >\n       spawned_process and container and\n       (proc.name in ("xmrig", "minerd", "cpuminer"))\n     output: >\n       MINING_ALERT: %evt.time,%container.name,%proc.name\n     priority: CRITICAL\n     tags: [container, crypto_mining, mitre_execution]\nRestart Falco to load the new rule using the following command:\n\n\n  systemctl restart falco\nTo test the rule, simulate a mining process execution with this command:\n\n\n  kubectl exec -n crypto-monitor deploy/suspicious-app -- sh -c "cp /bin/busybox /tmp/xmrig && /tmp/xmrig"\nCheck the Falco logs for alerts by running:\n\n\n  journalctl -u falco -f\nYou should see alerts formatted as follows: MINING_ALERT: timestamp,container_name,process_name.',
        checks: '',
        guide: {
          title: 'Falco',
          url: 'https://falco.org/docs/rules/supported-fields/',
          keywords:
            'Terminal shell in container; Write below binary dir; evt.time.s; user.uid; container.image.repository',
          cli: 'falco --help\nfalco --list=syscall | grep -E "evt.time|user.uid|container.id|proc.name"\n grep -n -A 20 "rule: Terminal shell in container" /etc/falco/falco_rules.yaml\nsystemctl list-units --type=service | grep falco',
          tip: 'Local rules load sau default. Giữ condition gốc; dùng override nếu phiên bản hỗ trợ hoặc copy rule. Falco tự thêm timestamp và priority. Kiểm tra JSON output, thư mục log và service thực tế.',
          memorize:
            '/etc/falco/falco_rules.local.yaml; priority; output; %evt.time.s; restart Falco.',
          status: 'Được phép',
          extra: [
            [
              'Override rules',
              'https://falco.org/docs/concepts/rules/overriding/',
              'Được phép',
            ],
            [
              'Falco configuration',
              'https://falco.org/docs/reference/daemon/config-options/',
              'Được phép',
            ],
          ],
          topic: 'falco',
        },
      },
      {
        n: 2,
        topics: ['NetworkPolicy', 'DNS'],
        weight: '5/100',
        task: 'A security team has identified that pods in the threat-prevention namespace are attempting to connect to known malicious IP ranges used for command and control servers.\nCreate a NetworkPolicy that:\nBlocks ALL egress traffic to the following malicious CIDR ranges:\n192.168.100.0/24\n10.0.99.0/24\nAllows DNS traffic (UDP and TCP port 53) to ensure basic network functionality\nAllows all other egress traffic except the blocked malicious ranges\nApplies to all pods in the threat-prevention namespace\nThe policy should be named block-malicious-egress and should not affect ingress traffic.',
        solution:
          'Malicious Egress Blocking Solution\nCreate a NetworkPolicy that effectively blocks egress to known malicious IP ranges while allowing all other traffic:\n\n\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata:\n  name: block-malicious-egress\n  namespace: threat-prevention\nspec:\n  podSelector: {}\n  policyTypes:\n  - Egress\n  egress:\n  - to:\n    - namespaceSelector:\n        matchLabels:\n          kubernetes.io/metadata.name: kube-system\n      podSelector:\n        matchLabels:\n          k8s-app: kube-dns\n    ports:\n    - port: 53\n      protocol: UDP\n    - port: 53\n      protocol: TCP\n  - to:\n    - ipBlock:\n        cidr: 0.0.0.0/0\n        except:\n        - 192.168.100.0/24\n        - 10.0.99.0/24\nTo apply the policy, use the following command:\n\n\nkubectl apply -f - <<EOF\n[above yaml content]\nEOF\nThis policy operates based on the following principles:\n\n\npodSelector: {} - This selector applies to all pods within the namespace.\npolicyTypes: [Egress] - This configuration only impacts outgoing traffic.\nThe ipBlock with the except clause permits all traffic except for the specified malicious ranges.\nTesting the Policy:\nTo test allowed traffic, use the command:\n\n\nkubectl exec -n threat-prevention test-pod -- curl --connect-timeout 3 www.google.com\nTo test blocked traffic (this should timeout), execute:\n\n\nkubectl exec -n threat-prevention test-pod -- curl --connect-timeout 3 http://192.168.100.10',
        checks:
          'Is the NetworkPolicy created?\nIs 192.168.100.0/24 blocked?\nIs 10.0.99.0/24 blocked?\nIs DNS UDP port 53 allowed?\nIs DNS TCP port 53 allowed?\nCan pods connect to allowed external services?',
        guide: {
          title: 'NetworkPolicy',
          url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
          keywords:
            'Network Policies; namespaceSelector podSelector; ipBlock except; default deny',
          cli: 'kubectl explain networkpolicy.spec.ingress.from\nkubectl explain networkpolicy.spec.egress.to\nkubectl explain networkpolicy.spec.egress.ports\nkubectl get pods -A --show-labels',
          tip: 'Một peer có cả hai selector = AND; hai phần tử list = OR. Policy additive; ipBlock except không phải explicit deny và có thể bị policy khác allow. Kiểm tra CNI, DNS TCP/UDP, IPv6 nếu cần.',
          memorize:
            'podSelector đích; policyTypes; ingress/from hoặc egress/to; ports cùng cấp from/to.',
          status: 'Được phép',
          extra: [],
          topic: 'net',
        },
      },
      {
        n: 3,
        topics: ['Pod hardening'],
        weight: '10/100',
        task: 'A pod named secure-app in the security-context namespace is currently running with excessive privileges. The container is capable of escalating privileges and executing as the root user, which presents a significant security risk.\nPlease modify the pod configuration to achieve the following objectives:\nPrevent privilege escalation\nEnsure the container operates as a non-root user\nSet the user ID to 101 and the group ID to 101\nUtilize the nginxinc/nginx-unprivileged:alpine image\nConfigure the container to listen on port 8080\nEnsure that the pod remains capable of serving web content on port 8080. You may need to delete and recreate the pod with the appropriate security context.',
        solution:
          "Privilege Escalation Prevention Solution\nTo secure the pod and prevent privilege escalation, follow these steps:\nDelete the existing insecure pod:\n\n\n  kubectl delete pod secure-app -n security-context --force --grace-period=0\nCreate a new pod with the appropriate security context:\n\n\n  apiVersion: v1\n   kind: Pod\n   metadata:\n     name: secure-app\n     namespace: security-context\n     labels:\n       app: secure-app\n   spec:\n     containers:\n     - name: app-container\n       image: nginxinc/nginx-unprivileged:alpine\n       securityContext:\n         allowPrivilegeEscalation: false\n         runAsUser: 101\n         runAsGroup: 101\n       ports:\n       - containerPort: 8080  # Non-privileged port\nApply the secure configuration:\n\n\n  kubectl apply -f - <<EOF\n   [above yaml content]\n   EOF\nCheck the security context:\n\n\n  kubectl get pod secure-app -n security-context -o jsonpath='{.spec.containers[0].securityContext}' | jq\nVerify the non-root user:\n\n\n  kubectl exec -n security-context secure-app -- whoami\nTest pod functionality:\n\n\n  kubectl exec -n security-context secure-app -- wget -q -O - http://127.0.0.1:8080",
        checks:
          'Is privilege escalation disabled?\nIs the group ID set to 101?\nIs the user ID set to 101?\nIs the nginx-unprivileged image being used?\nIs the container port set to 8080?\nIs the pod running successfully?\nIs the web server functioning correctly?',
        guide: {
          title: 'SecurityContext',
          url: 'https://kubernetes.io/docs/tasks/configure-pod-container/security-context/',
          keywords:
            'Configure a Security Context; readOnlyRootFilesystem; capabilities; runAsUser',
          cli: 'kubectl explain pod.spec.securityContext\nkubectl explain pod.spec.containers.securityContext\nkubectl rollout status deploy/NAME -n NS',
          tip: 'runAsUser có thể đặt Pod/container; container override Pod. readOnlyRootFilesystem và allowPrivilegeEscalation chỉ ở container. Giữ writable mounts cần thiết, kiểm tra mọi container/init container.',
          memorize:
            'runAsUser, runAsGroup, runAsNonRoot, capabilities.drop: [ALL], allowPrivilegeEscalation: false, readOnlyRootFilesystem: true.',
          status: 'Được phép',
          extra: [],
          topic: 'sc',
        },
      },
      {
        n: 4,
        topics: ['NetworkPolicy'],
        weight: '7/100',
        task: 'The web-apps namespace contains a frontend application that should only be accessible from specific sources.\nCreate a NetworkPolicy that:\nAllows ingress traffic on TCP port 80 to pods with label app: frontend ONLY from:\nPods in the same namespace with label app: backend\nAny pod in the monitoring namespace\nBlocks all other ingress traffic to the frontend pods\nDoes not affect egress traffic\nThe policy should be named frontend-access and should apply to the web-apps namespace.\nVerify that the policy correctly allows and blocks traffic as specified.',
        solution:
          'Network Policy for Ingress Control Solution\nCreate a NetworkPolicy to manage ingress traffic directed to the frontend pods.\nNetworkPolicy Definition:\n\n\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata:\n  name: frontend-access\n  namespace: web-apps\nspec:\n  podSelector:\n    matchLabels:\n      app: frontend\n  policyTypes:\n  - Ingress\n  ingress:\n  - from:\n    - podSelector:\n        matchLabels:\n          app: backend\n    - namespaceSelector:\n        matchLabels:\n          kubernetes.io/metadata.name: monitoring\n    ports:  \n    - protocol: TCP\n      port: 80\nTo apply the NetworkPolicy, execute the following command:\n\n\nkubectl apply -f - <<EOF\n[insert the above YAML content here]\nEOF\nVerification Commands:\nTo check the NetworkPolicy, run the following commands:\n\n\nkubectl get networkpolicy -n web-apps\nkubectl describe networkpolicy frontend-access -n web-apps\nTo test connectivity, execute the following script:\n\n\ncd /root\n./q4-check.sh\nExpected output :\n\n\nDetected Pods:\n  Frontend: frontend-7996796dbf-vgr49\n  Backend: backend-77f8b6986-l5hpd\n  Monitoring: prometheus-6d8f9c7b5-x2k4p\n  External: external-client-7c487fdcf-9t2lh\n\n\n1. Checking NetworkPolicy:\nNAME              POD-SELECTOR   AGE\nfrontend-access   app=frontend   31s\n\n\n2. Testing ALLOWED connections:\n   ✓ Backend pod -> Frontend: allowed (correct)\n   ✓ Monitoring namespace -> Frontend: allowed (correct)\n\n\n3. Testing BLOCKED connections:\n   ✓ Default namespace pod -> Frontend: blocked (correct)\n\n\n4. Testing egress (should not be affected):\n   ✓ Backend pod -> www.google.com: allowed (correct)\n\n\nNETWORK POLICY IS WORKING CORRECTLY',
        checks:
          'Is the NetworkPolicy created?\nDoes the policy target frontend pods?\nCan backend pods access the frontend service?\nMonitoring namespace can reach frontend?\nOther ingress blocked?',
        guide: {
          title: 'NetworkPolicy',
          url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
          keywords:
            'Network Policies; namespaceSelector podSelector; ipBlock except; default deny',
          cli: 'kubectl explain networkpolicy.spec.ingress.from\nkubectl explain networkpolicy.spec.egress.to\nkubectl explain networkpolicy.spec.egress.ports\nkubectl get pods -A --show-labels',
          tip: 'Một peer có cả hai selector = AND; hai phần tử list = OR. Policy additive; ipBlock except không phải explicit deny và có thể bị policy khác allow. Kiểm tra CNI, DNS TCP/UDP, IPv6 nếu cần.',
          memorize:
            'podSelector đích; policyTypes; ingress/from hoặc egress/to; ports cùng cấp from/to.',
          status: 'Được phép',
          extra: [],
          topic: 'net',
        },
      },
      {
        n: 5,
        topics: ['ClusterRoleBinding', 'RBAC', 'ClusterRole', 'RoleBinding'],
        weight: '6/100',
        task: 'A service account named ci-bot in the ci-cd namespace is bound cluster-wide to the ClusterRole ci-bot-role. This role lets it create, update and patch rolebindings and clusterrolebindings, so it could bind itself to cluster-admin and escalate its privileges.\nModify the RBAC configuration so that:\nci-bot can no longer create, update or patch rolebindings or clusterrolebindings anywhere in the cluster.\nci-bot keeps all of its other current permissions (on pods, services and configmaps).\nNo new permissions are added to ci-bot.',
        solution:
          'Service Account Restriction Solution\nThe ClusterRole ci-bot-role lets ci-bot create, update and patch rolebindings and clusterrolebindings. Because it is bound with a ClusterRoleBinding, this applies to the whole cluster, and ci-bot could bind itself to cluster-admin.\nRemove only the rule that grants those binding permissions and keep the rest of the role as it is. The existing ClusterRoleBinding keeps applying the role cluster-wide, so it does not need to change.\n\n\nkubectl edit clusterrole ci-bot-role\nThe role should end up with only this rule:\n\n\napiVersion: rbac.authorization.k8s.io/v1\nkind: ClusterRole\nmetadata:\n  name: ci-bot-role\nrules:\n- apiGroups: [""]\n  resources: ["pods", "services", "configmaps"]\n  verbs: ["get", "list", "watch", "create", "update", "delete"]\nVerify the binding permissions are gone (expected result: "no"):\n\n\nkubectl auth can-i create clusterrolebindings --as=system:serviceaccount:ci-cd:ci-bot\nkubectl auth can-i patch rolebindings -n ci-cd --as=system:serviceaccount:ci-cd:ci-bot\nVerify the existing permissions are kept (expected result: "yes"):\n\n\nkubectl auth can-i create pods -n ci-cd --as=system:serviceaccount:ci-cd:ci-bot\nkubectl auth can-i delete configmaps -n ci-cd --as=system:serviceaccount:ci-cd:ci-bot',
        checks:
          'Cannot modify clusterrolebindings?\nCannot modify rolebindings?\nCurrent permissions retained in ci-cd?\nNo new permissions added?',
        guide: {
          title: 'RBAC',
          url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
          keywords:
            'Using RBAC Authorization; RoleBinding; kubectl auth can-i',
          cli: 'kubectl auth can-i --help\nkubectl create role --help\nkubectl create rolebinding --help\nkubectl get rolebinding -A -o wide\nkubectl get clusterrolebinding -o wide',
          tip: 'RBAC additive, không có deny; kiểm tra group bindings. roleRef immutable; rules sửa được. pods không bao gồm pods/exec. Quyền tạo binding không tự cho phép bind cluster-admin nếu thiếu bind hoặc quyền tương ứng.',
          memorize:
            'apiGroups: [""] cho pods/secrets/configmaps; --as=USER; --as=system:serviceaccount:NS:SA.',
          status: 'Được phép',
          extra: [],
          topic: 'rbac',
          specific:
            'Giữ quyền pods/services/configmaps hiện có; bỏ rule binding. Xác minh các verbs create/update/patch trên cả rolebindings và clusterrolebindings.',
        },
      },
      {
        n: 6,
        topics: ['Pod hardening', 'Read-Only Filesystem'],
        weight: '8/100',
        task: "A deployment named data-processor in the immutable-apps namespace is currently at risk of file system attacks due to the use of a writable root filesystem.\nThe deployment has the following volumes mounted for writable storage:\n/tmp\n/var/log\n/var/cache/nginx\n/var/run\nYour task is to:\nConfigure the containers to utilize a read-only root filesystem\nEnsure that the application retains the capability to write to the mounted volumes\nConfirm that the nginx web server remains operational\nPlease modify the deployment as necessary and test the application's functionality.",
        solution:
          'Read-Only Root Filesystem Solution\nObjective: Enable a read-only root filesystem while ensuring full functionality of the application.\nStep 1: Patch the deployment to enable readOnlyRootFilesystem:\n\n\nkubectl patch deployment data-processor -n immutable-apps -p \'{\n  "spec": {\n    "template": {\n      "spec": {\n        "containers": [\n          {\n            "name": "processor-container",\n            "securityContext": {\n              "readOnlyRootFilesystem": true\n            }\n          }\n        ]\n      }\n    }\n  }\n}\'\nStep 2: Wait for the rollout to complete:\n\n\nkubectl rollout status deployment/data-processor -n immutable-apps\nStep 3: Test writable directories:\n\n\n# Expected to succeed - writing to mounted volumes\nkubectl exec -n immutable-apps <pod-name> -- sh -c "echo \'test\' > /tmp/testfile"\nkubectl exec -n immutable-apps <pod-name> -- sh -c "echo \'log\' > /var/log/nginx/test.log"\n\n\n# Expected to fail - writing to root filesystem  \nkubectl exec -n immutable-apps <pod-name> -- sh -c "echo \'fail\' > /etc/testfile"\nStep 4: Test application functionality:\n\n\nkubectl exec -n immutable-apps <pod-name> -- wget -q -O - http://127.0.0.1:80',
        checks:
          'Is readOnlyRootFilesystem set to true?\nIs the pod running successfully with read-only root?\nIs the root filesystem actually read-only?\nCan the pod still serve nginx normally?',
        guide: {
          title: 'SecurityContext',
          url: 'https://kubernetes.io/docs/tasks/configure-pod-container/security-context/',
          keywords:
            'Configure a Security Context; readOnlyRootFilesystem; capabilities; runAsUser',
          cli: 'kubectl explain pod.spec.securityContext\nkubectl explain pod.spec.containers.securityContext\nkubectl rollout status deploy/NAME -n NS',
          tip: 'runAsUser có thể đặt Pod/container; container override Pod. readOnlyRootFilesystem và allowPrivilegeEscalation chỉ ở container. Giữ writable mounts cần thiết, kiểm tra mọi container/init container.',
          memorize:
            'runAsUser, runAsGroup, runAsNonRoot, capabilities.drop: [ALL], allowPrivilegeEscalation: false, readOnlyRootFilesystem: true.',
          status: 'Được phép',
          extra: [],
          topic: 'sc',
        },
      },
      {
        n: 7,
        topics: ['Dockerfile hardening', 'Supply Chain Security', 'Distroless Images'],
        weight: '5/100',
        task: 'A Dockerfile at /opt/course/image/api-server.Dockerfile is currently using a full Ubuntu base image with unnecessary packages that increase the attack surface.\nConvert the Dockerfile to use a minimal distroless base image by:\nChanging the base image from ubuntu:20.04 to gcr.io/distroless/base\nRemoving the lines that install packages or need a shell (distroless has no apt-get, dpkg or bash)\nCopying only the necessary application binary\nSetting the non-root user nonroot (UID: 65532)\nUsing the exec form for ENTRYPOINT\nDo not add any new lines - only modify existing ones. The application binary is a Go binary that listens on port 8080.',
        solution:
          'Minimal Base Images Solution\nConvert the Dockerfile from an Ubuntu base image to a distroless base image.\nOriginal Dockerfile:\n\n\nFROM ubuntu:20.04\nRUN apt-get update && apt-get install -y curl wget python3 python3-pip\nRUN useradd -m appuser\nCOPY ./app-server /app/server\nRUN chmod +x /app/server\nUSER root\nENTRYPOINT /app/server\nSecure Dockerfile:\n\n\nFROM gcr.io/distroless/base\nCOPY ./app-server /app/server\nUSER nonroot:nonroot\nENTRYPOINT ["/app/server"]\nApply the changes:\n\n\ncat > /opt/course/image/api-server.Dockerfile <<\'EOF\'\nFROM gcr.io/distroless/base\nCOPY ./app-server /app/server\nUSER nonroot:nonroot\nENTRYPOINT ["/app/server"]\nEOF',
        checks:
          'Is the base image changed to distroless?\nAre package managers and unnecessary packages removed?\nIs the user set to nonroot?\nDoes ENTRYPOINT use exec form?\nIs the Dockerfile still minimal (no new lines added)?',
        guide: {
          title: 'Dockerfile hardening',
          url: 'https://docs.docker.com/reference/dockerfile/',
          keywords:
            'Dockerfile USER; apk version constraint; distroless exec form; build secrets',
          cli: 'man docker-build\ndocker build --help\napk add --help  # nếu apk có sẵn',
          tip: "Quote version constraint: apk add 'nginx>=1.18.0' (dấu > có thể redirect). Giữ số dòng theo đề. COPY secret rồi rm vẫn lộ trong layer. Distroless không có shell; binary cần executable và tương thích thư viện.",
          memorize:
            'FROM, RUN, COPY, USER, ENTRYPOINT exec form; ARG/ENV không dùng cho secrets.',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [],
          topic: 'dockerfile',
          specific:
            'Nếu binary chưa executable, cần chuẩn bị quyền trước khi COPY hoặc dùng COPY --chmod=755 trên dòng sẵn có. Không dùng RUN chmod trong distroless.',
        },
      },
      {
        n: 8,
        topics: ['Pod hardening', 'Kubesec', 'Static Analysis'],
        weight: '9/100',
        task: 'A pod definition file at /root/CKS/data-processor.yaml has excessive Linux capabilities that pose a security risk. The pod data-processor-1 runs in the default namespace.\nSecure the pod by:\nDropping ALL Linux capabilities by default\nAdding back only the NET_BIND_SERVICE capability\nEnsuring the pod can still bind to port 8080\nGenerating a kubesec scan report after fixing the pod\nOnce done, generate the report again and save it to /root/CKS/capabilities-report.txt',
        solution:
          "Capabilities Reduction Solution\nThe current pod possesses excessive Linux capabilities that must be restricted in accordance with the principle of least privilege.\nIn the file /root/CKS/data-processor.yaml, you will observe the following:\nOriginal Pod Capabilities:\nNET_ADMIN (network administration)\nSYS_ADMIN (system administration)\nNET_RAW (raw network access)\nSYS_PTRACE (process debugging)\nPlease replace the original capabilities with the following secure configuration:\nSecure Configuration:\n\n\nsecurityContext:\n  capabilities:\n    drop:\n    - ALL\n    add:\n    - NET_BIND_SERVICE\nTo apply the changes, delete and recreate the pod using the following commands:\n\n\nkubectl delete pod data-processor-1 --force --grace-period=0\nkubectl create -f /root/CKS/data-processor.yaml\nNext, verify that the pod is running with the command:\n\n\nkubectl get pod data-processor-1\nCheck the applied capabilities with the following command:\n\n\nkubectl get pod data-processor-1 -o jsonpath='{.spec.containers[0].securityContext.capabilities}' | jq\nTest the pod's functionality by executing:\n\n\nkubectl exec data-processor-1 -- wget -q -O - http://127.0.0.1:8080\nFinally, generate a kubesec report using:\n\n\nkubesec scan /root/CKS/data-processor.yaml > /root/CKS/capabilities-report.txt",
        checks:
          'Are all capabilities dropped by default?\nIs only NET_BIND_SERVICE capability added?\nIs the pod running successfully with the restricted capabilities?\nCan the pod still serve nginx on port 8080?\nWas the report generated in /root/CKS/capabilities-report.txt with a PASSED score?',
        guide: {
          title: 'Kubesec',
          url: 'https://kubesec.io/',
          keywords: 'kubesec scan; scoring critical; SYS_ADMIN',
          cli: 'kubesec --help\nkubesec scan --help\nkubesec scan /root/CKS/simple-pod.yaml | jq ".[].scoring.critical"',
          tip: 'Nguồn chỉ yêu cầu bỏ SYS_ADMIN ở simple-webapp-1. Không cần apply Pod nếu đề chỉ sửa file. valid true không đồng nghĩa pass; score 0 có thể pass.',
          memorize:
            'kubesec scan FILE > REPORT; bỏ critical theo selector.',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [],
          topic: 'kubesec',
        },
      },
      {
        n: 9,
        topics: ['Pod Security Standards'],
        weight: '10/100',
        task: 'The financial-apps namespace contains sensitive financial applications that require strict security controls.\nConfigure Pod Security Admission to:\nEnforce the restricted policy level on the financial-apps namespace\nUse the latest version of the Pod Security Standards\nAdd a warning level for the baseline policy to alert on less strict pods\nLabel the namespace appropriately for the PSA controller\nVerify that the configuration is working by attempting to create a privileged pod and observing the rejection.',
        solution:
          'Pod Security Admission Solution\nConfigure Pod Security Admission to enforce the restricted policy on the financial-apps namespace:\nApply PSA Labels to the Namespace:\n\n\nkubectl label namespace financial-apps \\\n  pod-security.kubernetes.io/enforce=restricted \\\n  pod-security.kubernetes.io/enforce-version=latest \\\n  pod-security.kubernetes.io/warn=baseline \\\n  pod-security.kubernetes.io/warn-version=latest \\\n  --overwrite\nVerify Configurations:\n\n\nkubectl get namespace financial-apps --show-labels\nTest PSA Enforcement:\n\n\n# vi privileged-pod.yaml\napiVersion: v1\nkind: Pod\nmetadata:\n  name: test-privileged\n  namespace: financial-apps\nspec:\n  containers:\n  - name: test\n    image: busybox\n    command: ["sleep", "3600"]\n    securityContext:\n      privileged: true\n      runAsUser: 0\nApply and Observe Rejection:\n\n\nkubectl apply -f privileged-pod.yaml\n# Expected output: "forbidden: violates Pod Security Standard"',
        checks:
          'Is the restricted policy enforced on the namespace?\nIs the latest PSA version configured?\nAre baseline policy warnings configured?\nDoes PSA successfully block privileged pods?\nIs the compliant deployment running successfully?',
        guide: {
          title: 'Pod Security Admission',
          url: 'https://kubernetes.io/docs/concepts/security/pod-security-standards/',
          keywords:
            'Pod Security Standards restricted; enforce baseline; Pod Security Admission',
          cli: 'kubectl describe rs -n NAMESPACE\nkubectl get ns --show-labels\nkubectl explain pod.spec.containers.securityContext',
          tip: 'PSA không xóa Pod cũ. Nếu yêu cầu Pod chạy, sửa template theo FailedCreate; nếu yêu cầu từ chối, label rồi xóa Pod, không xóa RS. runAsNonRoot không tự chọn UID; kiểm tra image nếu vẫn lỗi.',
          memorize:
            'restricted: runAsNonRoot, seccomp RuntimeDefault, drop ALL, allowPrivilegeEscalation false; baseline cấm hostPath.',
          status: 'Được phép',
          extra: [
            [
              'Namespace labels',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/',
              'Được phép',
            ],
            [
              'Cluster defaults',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-admission-controller/',
              'Được phép',
            ],
          ],
          topic: 'psa',
        },
      },
      {
        n: 10,
        topics: ['Seccomp', 'Pod hardening'],
        weight: '4/100',
        task: 'A security audit identified that containers in the secure-runtime namespace could be vulnerable to process debugging attacks. There is already a pod named secure-app running in this namespace.\nYour task is to:\nCreate a custom seccomp profile that:\nBlocks the ptrace and process_vm_readv syscalls to prevent process debugging\nAllows all other syscalls to maintain application functionality (use SCMP_ACT_ALLOW as the default action)\nUses SCMP_ACT_ERRNO action for the blocked syscalls\nSave the profile as /var/lib/kubelet/seccomp/profiles/block-debug.json\nConfigure the existing secure-app pod to use this custom seccomp profile\nEnsure the pod remains functional and can still serve nginx content after applying the seccomp profile\nNote: You may need to restart or recreate the pod to apply the seccomp profile changes.',
        solution:
          'Syscall Filtering with Seccomp Solution\nCreate the custom seccomp profile:\n\n\ncat > /var/lib/kubelet/seccomp/profiles/block-debug.json <<\'EOF\'\n{\n    "defaultAction": "SCMP_ACT_ALLOW",\n    "syscalls": [\n        {\n            "names": [\n                "ptrace",\n                "process_vm_readv"\n            ],\n            "action": "SCMP_ACT_ERRNO"\n        }\n    ]\n}\nEOF\nApply the seccomp profile to the existing pod:\nSince it is not possible to modify a running pod\'s security context directly, the pod must be recreated:\n\n\n# Delete the existing pod\nkubectl delete pod secure-app -n secure-runtime\n\n\n# Create a new pod with the seccomp profile\nkubectl apply -f - <<\'EOF\'\napiVersion: v1\nkind: Pod\nmetadata:\n  name: secure-app\n  namespace: secure-runtime\nspec:\n  securityContext:\n    seccompProfile:\n      type: Localhost\n      localhostProfile: profiles/block-debug.json\n  containers:\n  - name: nginx-container\n    image: nginx:alpine\n    ports:\n    - containerPort: 80\nEOF',
        checks:
          'Does the pod use the correct seccomp profile?\nIs the pod running successfully?\nDoes the seccomp profile block debugging syscalls?\nIs the default action set to allow?\nCan the pod still serve nginx normally?',
        guide: {
          title: 'Seccomp',
          url: 'https://kubernetes.io/docs/tutorials/security/seccomp/',
          keywords:
            'Restrict syscalls Seccomp; localhostProfile; SCMP_ACT_ERRNO',
          cli: 'kubectl explain pod.spec.securityContext.seccompProfile\nls /var/lib/kubelet/seccomp/profiles\njq . /root/CKS/audit.json',
          tip: 'mkdir -p profiles trước khi mv. Profile phải tồn tại trên node chạy Pod. SCMP_ACT_LOG chỉ log, không chặn. Với custom profile defaultAction ALLOW + ERRNO theo đúng đề.',
          memorize:
            '/var/lib/kubelet/seccomp; Localhost; profiles/audit.json (relative path).',
          status: 'Được phép',
          extra: [],
          topic: 'seccomp',
        },
      },
      {
        n: 11,
        topics: ['SBOM / SPDX', 'Supply Chain Security'],
        weight: '7/100',
        task: "A deployment named fruits in the namespace salad has three containers:\napple\nbanana\nkiwi\nOne of these containers has the package curl installed. Identify which container has that package from the running containers, and create an SBOM SPDX for the container's image.\nUse the tarball archive of that particular image stored under /root/ImageTarballs directory for generating the SPDX JSON. The archives have names matching their images.\nSave the output in ~/bugged-fruit.spdx. Save the container name in ~/bugged-container.txt.\nNote: bom and all its required dependencies are already installed.",
        solution:
          'First, check the deployments running in the salad namespace by executing the following command:\n\n\nkubectl get deployments -n salad\nNext, run the following command in succession to fetch the container name and save it to a text file:\n\n\nkubectl exec -n salad fruits-<string> -c apple -- apk info | grep curl && echo apple > ~/bugged-container.txt\nPlease repeat this process for both the kiwi and banana containers.\nTo determine the image name used in the container, describe the pod and check the Containers section in the output using the command:\n\n\nkubectl describe pod fruits-54665c68db-mcwg9 -n salad\nNote that your pod name may vary.\nAfter identifying the image name, navigate to the /root/ImageTarballs/ directory to locate the tarball associated with that image.\nFinally, execute the following command to generate the SPDX JSON:\n\n\nbom generate --image-archive /root/ImageTarballs/<image_name>.tar --format json --output ~/bugged-fruit.spdx\nEnsure to replace <image_name> with the actual name of the tar file.',
        checks:
          'Is SPDX JSON SBOM for the image with curl installed, stored at ~/bugged-fruit.spdx?\nIs the container name stored in ~/bugged-container.txt?',
        guide: {
          title: 'SBOM / BOM',
          url: 'https://kubernetes-sigs.github.io/bom/cli-reference/',
          keywords: 'bom generate image-archive format output',
          cli: 'bom generate --help | grep -E "archive|format|output"\nkubectl get pods -n salad\nkubectl exec -n salad POD -c apple -- apk info -e curl',
          tip: 'Dùng apk info -e curl để không nhầm libcurl. Xác định image từ Pod, không lấy tên container làm tên archive. Kiểm tra jq .spdxVersion.',
          memorize:
            'bom generate --image-archive FILE --format json --output FILE; -c container.',
          status: 'Được phép',
          extra: [],
          topic: 'bom',
        },
      },
      {
        n: 12,
        topics: ['Ingress', 'TLS Secret', 'Traefik', 'HTTPS Redirect'],
        weight: '4/100',
        task: 'The secure-web namespace contains a web application deployment secure-app exposed by a service of the same name.\nCreate an ingress resource named secure-ingress with the following security requirements:\nRoute traffic for host secure-app.company.com to the backend service on path /\nEnable TLS using the existing secret web-tls in the secure-web namespace\nConfigure the ingress to:\nForce SSL redirect (HTTP to HTTPS) by adding the annotation nginx.ingress.kubernetes.io/ssl-redirect: "true"\nUse the nginx ingress class\nAdd the annotation nginx.ingress.kubernetes.io/ssl-passthrough: "false"\nEnsure the ingress only accepts HTTPS traffic\nVerify the ingress is working with TLS termination by testing through the ingress controller\'s NodePort. The ingress controller in this cluster is Traefik (Kubernetes Ingress NGINX provider); it serves the nginx IngressClass and understands nginx.ingress.kubernetes.io annotations.\nNote: The ingress controller (Traefik, traefik namespace) uses NodePorts for external access. Use the correct HTTPS NodePort assigned to the traefik service.',
        solution:
          'Use kubectl get svc traefik -n traefik to find the correct NodePort for HTTPS.\nIngress with TLS Solution\nCreate the ingress resource with TLS configuration and security annotations:\n\n\napiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata:\n  name: secure-ingress\n  namespace: secure-web\n  annotations:\n    nginx.ingress.kubernetes.io/ssl-redirect: "true"\n    nginx.ingress.kubernetes.io/ssl-passthrough: "false"\nspec:\n  ingressClassName: nginx\n  tls:\n  - hosts:\n    - secure-app.company.com\n    secretName: web-tls\n  rules:\n  - host: secure-app.company.com\n    http:\n      paths:\n      - path: /\n        pathType: Prefix\n        backend:\n          service:\n            name: secure-app\n            port:\n              number: 80\nNote: The ingress controller in this cluster is Traefik (Kubernetes Ingress NGINX provider); it serves the nginx IngressClass and understands nginx.ingress.kubernetes.io annotations.\nVerification\nEnsure that ingress pods are healthy. Check the ingress status and TLS configuration using the following commands:\n\n\nkubectl get ingress secure-ingress -n secure-web\nkubectl describe ingress secure-ingress -n secure-web\nVerify Annotations\nTo confirm that the annotations are set correctly, execute the following command:\n\n\nkubectl get ingress secure-ingress -n secure-web -o jsonpath=\'{.metadata.annotations}\'\nTest the Ingress\nFirst, find the NodePort assigned to the ingress controller for HTTPS:\n\n\nNODE_PORT=$(kubectl get svc traefik -n traefik -o jsonpath=\'{.spec.ports[?(@.name=="https")].nodePort}\')\necho "HTTPS NodePort: $NODE_PORT"\nHTTPS Test: This should succeed.\n\n\ncurl -k -H "Host: secure-app.company.com" https://localhost:$NODE_PORT/\nExpected output:\n\n\n<!DOCTYPE html>\n<html>\n<head>\n<title>Welcome to nginx!<\/title>\n<style>\nhtml { color-scheme: light dark; }\nbody { width: 35em; margin: 0 auto;\nfont-family: Tahoma, Verdana, Arial, sans-serif; }\n<\/style>\n<\/head>\n<body>\n<h1>Welcome to nginx!<\/h1>\n<p>If you see this page, the nginx web server is successfully installed and\nworking. Further configuration is required.<\/p>\n\n\n<p>For online documentation and support please refer to\n<a href="http://nginx.org/">nginx.org<\/a>.<br/>\nCommercial support is available at\n<a href="http://nginx.com/">nginx.com<\/a>.<\/p>\n\n\n<p><em>Thank you for using nginx.<\/em><\/p>\n<\/body>\n<\/html>\nHTTP Test: This should redirect to HTTPS (308 redirect).\n\n\nHTTP_PORT=$(kubectl get svc traefik -n traefik -o jsonpath=\'{.spec.ports[?(@.name=="http")].nodePort}\')\ncurl -v -H "Host: secure-app.company.com" http://localhost:$HTTP_PORT/\nExpected: Should show a 308 redirect to HTTPS.\nAlternative test using the actual service:\n\n\n# Get the ingress controller service details\nkubectl get svc traefik -n traefik\n\n\n# The output will show the actual NodePorts assigned, for example:\n# NAME      TYPE       CLUSTER-IP      EXTERNAL-IP   PORT(S)                      AGE\n# traefik   NodePort   10.96.123.456   <none>        80:30080/TCP,443:30443/TCP   5m\n\n\n# In this example, use:\n# curl -k -H "Host: secure-app.company.com" https://localhost:30443/',
        checks:
          'Is the ingress resource created?\nIs the TLS secret properly attached?\nIs the hostname properly set?\nIs SSL redirect annotation set?\nIs the nginx ingress class set?\nIs SSL passthrough properly configured?\nCan we reach the application via HTTPS through the ingress?',
        guide: {
          title: 'Ingress TLS',
          url: 'https://kubernetes.io/docs/concepts/services-networking/ingress/#tls',
          keywords:
            'Ingress TLS; ingressClassName; kubectl create ingress; rewrite-target; ssl-redirect',
          cli: 'kubectl create ingress --help\nkubectl explain ingress.spec.tls\nkubectl get svc -n traefik\nkubectl get svc -n space',
          tip: 'Dùng Service port, không phải targetPort. Đề 1 dùng CLUSTER-IP, đề 2/3 dùng EXTERNAL-IP thực tế (có thể là spec.externalIPs). Nếu test NodePort dùng IP node và curl --resolve để đúng SNI. Annotation redirect không tự bật TLS.',
          memorize:
            '--rule="HOST/=SERVICE:PORT,tls=SECRET"; secret cùng namespace; pathType Prefix.',
          status: 'Được phép',
          extra: [
            [
              'NGINX annotations',
              'https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/annotations/',
              'Được phép',
            ],
          ],
          topic: 'ing',
        },
      },
      {
        n: 13,
        topics: ['NetworkPolicy', 'DNS'],
        weight: '7/100',
        task: 'The external-services namespace contains applications that need controlled access to external APIs and services.\nCreate a NetworkPolicy that:\nAllows egress traffic ONLY to specific external services:\nDNS servers (port 53, UDP and TCP)\nHTTPS services (TCP port 443)\nA specific API endpoint at api.company.com (TCP port 8443) - assume this resolves to IP range 192.168.100.0/24\nBlocks all other egress traffic from the namespace\nApplies to all pods in the external-services namespace\nThe policy should be named restrict-egress and should use a CIDR block for the API endpoint.',
        solution:
          'Egress Network Policy Solution\nCreate a NetworkPolicy to restrict egress traffic from the external-services namespace.\nNetworkPolicy Definition:\n\n\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata:\n  name: restrict-egress\n  namespace: external-services\nspec:\n  podSelector: {}\n  policyTypes:\n  - Egress\n  egress:\n  # Allow DNS to any destination\n  - ports:\n    - port: 53\n      protocol: UDP\n    - port: 53\n      protocol: TCP\n  # Allow HTTPS to any destination\n  - ports:\n    - port: 443\n      protocol: TCP\n  # Allow specific API endpoint (api.company.com -> 192.168.100.0/24)\n  - ports:\n    - port: 8443\n      protocol: TCP\n    to:\n    - ipBlock:\n        cidr: 192.168.100.0/24\nApply the policy with the following command:\n\n\nkubectl apply -f - <<EOF\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata:\n  name: restrict-egress\n  namespace: external-services\nspec:\n  podSelector: {}\n  policyTypes:\n  - Egress\n  egress:\n  - ports:\n    - port: 53\n      protocol: UDP\n    - port: 53\n      protocol: TCP\n  - ports:\n    - port: 443\n      protocol: TCP\n  - ports:\n    - port: 8443\n      protocol: TCP\n    to:\n    - ipBlock:\n        cidr: 192.168.100.0/24\nEOF\nPolicy Explanation:\npodSelector: {} applies to all pods in the namespace.\npolicyTypes: [Egress] restricts control to outgoing traffic only.\nDNS Access: Allows UDP and TCP traffic on port 53 to any destination.\nHTTPS Access: Allows TCP traffic on port 443 to any destination for secure web traffic.\nCustom API: Allows TCP traffic on port 8443 to the specific CIDR block 192.168.100.0/24.\nImplicit Deny: All other egress traffic is blocked by default.\nTesting the Policy:\nYou can execute the following script to test the policy functionality:\n\n\ncd /root\n./q13_check.sh\nExpected output :\n\n\n=== Comprehensive NetworkPolicy Test (pod: client-5f7d8c9b4-abcde) ===\n   ✓ 1. DNS resolution: allowed (correct)\n   ✓ 2. HTTPS (port 443): allowed (correct)\n   ✓ 3. HTTP (port 80): blocked (correct)\n   ✓ 4. FTP (port 21): blocked (correct)\n   ✓ 5. SSH (port 22): blocked (correct)\n=== NetworkPolicy Test Complete ===\nSummary: DNS and HTTPS allowed, other ports blocked - POLICY WORKING CORRECTLY',
        checks:
          'Is the NetworkPolicy configured for egress control?\nIs DNS (port 53) access allowed?\nIs HTTPS (port 443) access allowed?\nIs custom API port (8443) access allowed?\nIs the correct IP range (192.168.100.0/24) configured for the API?',
        guide: {
          title: 'NetworkPolicy',
          url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
          keywords:
            'Network Policies; namespaceSelector podSelector; ipBlock except; default deny',
          cli: 'kubectl explain networkpolicy.spec.ingress.from\nkubectl explain networkpolicy.spec.egress.to\nkubectl explain networkpolicy.spec.egress.ports\nkubectl get pods -A --show-labels',
          tip: 'Một peer có cả hai selector = AND; hai phần tử list = OR. Policy additive; ipBlock except không phải explicit deny và có thể bị policy khác allow. Kiểm tra CNI, DNS TCP/UDP, IPv6 nếu cần.',
          memorize:
            'podSelector đích; policyTypes; ingress/from hoặc egress/to; ports cùng cấp from/to.',
          status: 'Được phép',
          extra: [],
          topic: 'net',
        },
      },
      {
        n: 14,
        topics: ['Istio mTLS'],
        weight: '7/100',
        task: 'The namespace encrypted has two applications, alpha and beta.\nSince these applications handle critical communications, enforce strict mTLS using Istio in the encrypted namespace.\nCreate a PeerAuthentication named default in the encrypted namespace with STRICT mTLS mode.\nMake sure that the workloads have the istio sidecar injected.\nNote: istio and istioctl have already been installed for you.',
        solution:
          'To begin, enable Istio sidecar injection in the designated namespace by executing the following command:\n\n\nkubectl label namespace encrypted istio-injection=enabled --overwrite\nNext, proceed to restart the deployments with the following commands:\n\n\nkubectl rollout restart deployment alpha -n encrypted\nkubectl rollout restart deployment beta -n encrypted\nNow, apply the PeerAuthentication policy to enforce STRICT mTLS by running the command below:\n\n\ncat <<EOF | kubectl apply -f -\napiVersion: security.istio.io/v1beta1\nkind: PeerAuthentication\nmetadata:\n  name: default\n  namespace: encrypted\nspec:\n  mtls:\n    mode: STRICT\nEOF\nAfter that, check for sidecar injection by using this command:\n\n\nkubectl describe pod -n encrypted alpha-6dc74c94df-8qwfj\nAt this point, you should observe two containers running within the alpha and beta pods.\nFinally, verify the peer authentication by executing:\n\n\nkubectl get peerauthentication -n encrypted\nYou should see a resource named default.',
        checks:
          'Has the istio-proxy sidecar been injected for the alpha deployment?\nHas the istio-proxy sidecar been injected for the beta deployment?\nPeerAuthentication default with STRICT mTLS?',
        guide: {
          title: 'Istio mTLS',
          url: 'https://istio.io/latest/docs/reference/config/security/peer_authentication/',
          keywords:
            'PeerAuthentication STRICT; sidecar injection; auto mTLS',
          cli: 'kubectl api-resources | grep peerauthentication\nkubectl explain peerauthentication.spec.mtls\nistioctl --help\nistioctl proxy-status',
          tip: 'Label namespace rồi restart Deployments. Namespace-wide PeerAuthentication không cần selector. Kiểm tra version CRD, revision labels và sidecar overrides.',
          memorize:
            'istio-injection=enabled; PeerAuthentication mode STRICT; security.istio.io/v1 hoặc v1beta1 tùy CRD.',
          status: 'Được phép',
          extra: [
            [
              'Sidecar injection',
              'https://istio.io/latest/docs/setup/additional-setup/sidecar-injection/',
              'Được phép',
            ],
          ],
          topic: 'istio',
        },
      },
      {
        n: 15,
        topics: ['TLS Secret', 'Kubernetes Secrets', 'Secret Volume'],
        weight: '2/100',
        task: 'In the namespace code, create a TLS secret code-secret with the following certificate and key provided:\ncert: /root/custom-cert.crt\nkey: /root/custom-key.key\nAttach that secret as a volume named secret-volume in the deployment code-server and mount it to the container at path /etc/code/tls.',
        solution:
          'First, create the TLS secret by executing the following command:\n\n\nkubectl create secret tls code-secret \\\n  --cert=/root/custom-cert.crt \\\n  --key=/root/custom-key.key \\\n  -n code\nNext, edit the deployment to mount the secret:\n\n\nkubectl edit deployment code-server -n code\nIn the spec.template.spec section, add the following configuration:\n\n\nvolumes:\n- name: secret-volume\n  secret:\n    secretName: code-secret\nWithin the spec.template.spec.containers section, incorporate the volume mount as follows:\n\n\nvolumeMounts:\n- name: secret-volume\n  mountPath: /etc/code/tls\n  readOnly: true\nAfter making these changes, save and exit the deployment.',
        checks:
          'Is the code-secret secret created in the namespace code with the mentioned specs?\nIs the secret mounted as a volume on the container in the deployment code-server?',
        guide: {
          title: 'TLS Secret',
          url: 'https://kubernetes.io/docs/concepts/configuration/secret/#tls-secrets',
          keywords:
            'TLS Secrets; kubectl create secret tls; secret volume defaultMode',
          cli: 'kubectl create secret tls --help\nkubectl explain pod.spec.volumes.secret\nopenssl x509 -help',
          tip: 'tls.crt/tls.key tự tạo. Mount không tự bật HTTPS. defaultMode: 0400 (YAML) là 256 decimal; root-owned 0400 có thể không đọc được bởi non-root UID, kiểm tra yêu cầu và quyền thực tế.',
          memorize:
            'kubectl create secret tls NAME --cert=FILE --key=FILE -n NS; secretName; readOnly.',
          status: 'Được phép',
          extra: [],
          topic: 'tls',
        },
      },
      {
        n: 16,
        topics: ['CIS / kube-bench', 'etcd'],
        weight: '4/100',
        task: 'Run a CIS Benchmark scan using kube-bench and fix the etcd data directory permission issue.\ns:\nRun kube-bench to scan the master components\nIdentify the etcd data directory permission violations\nRequirements:\nUse kube-bench with appropriate targets to find the issue\nRestrict etcd directory permissions to the CIS recommended level\nApply the fixes recursively to all files and subdirectories\nVerify that the fix resolves the violation\nkube-bench is pre-installed. Focus on finding and fixing the etcd data directory permission issue specifically. Note: You may need to apply permissions recursively to ALL possible etcd directories and their contents.',
        solution:
          'CIS Benchmark etcd Permission Fix\nStep 1: Run CIS Benchmark Scan\n\n\nkube-bench run --targets master\nStep 2: Identify the etcd Permission Issue\nLook for output like this in the scan results:\n\n\n[FAIL] 1.1.11 Ensure that the etcd data directory permissions are set to 700 or more restrictive (Automated)\n[FAIL] 1.1.12 Ensure that the etcd data directory ownership is set to etcd:etcd (Automated)\nStep 3: Comprehensive etcd Directory Permission Fix\n\n\n# Create etcd user/group if they don\'t exist\ngroupadd etcd 2>/dev/null || true\nuseradd -r -g etcd -s /bin/false etcd 2>/dev/null || true\n\n\n# Apply comprehensive fixes to ALL possible etcd directories\nfor dir in /var/lib/etcd /var/lib/etcd-data /var/lib/kubernetes/etcd /etc/kubernetes/etcd; do\n    if [ -d "$dir" ]; then\n        echo "Securing etcd directory: $dir"\n        # Set directory permissions to 700 recursively\n        find "$dir" -type d -exec chmod 700 {} \\;\n        # Set file permissions to 600 recursively\n        find "$dir" -type f -exec chmod 600 {} \\;\n        # Set ownership to etcd:etcd recursively\n        chown -R etcd:etcd "$dir"\n    fi\ndone\n\n\n# Specifically fix the member subdirectory which contains actual etcd data\nif [ -d "/var/lib/etcd/member" ]; then\n    echo "Securing etcd member directory"\n    find /var/lib/etcd/member -type d -exec chmod 700 {} \\;\n    find /var/lib/etcd/member -type f -exec chmod 600 {} \\;\n    chown -R etcd:etcd /var/lib/etcd/member\nfi\nStep 4: Verify the Fix\n\n\n# Check current permissions (should show drwx------ for all directories)\necho "=== Current etcd permissions ==="\nls -ld /var/lib/etcd\nfind /var/lib/etcd -type d -exec ls -ld {} \\; 2>/dev/null | head -10\n\n\n# Run kube-bench again to verify the fix\nkube-bench run --targets master --check 1.1.11,1.1.12\n\n\n# Check if both tests pass\nkube-bench run --targets master 2>/dev/null | grep -E "1.1.1[12]" | grep PASS\nAlternative Comprehensive Fix (if above doesn\'t work)\n\n\n# Stop kubelet temporarily to ensure no file locks\nsystemctl stop kubelet 2>/dev/null || true\n\n\n# Apply permissions to ALL discovered etcd directories\nfind / -name "*etcd*" -type d 2>/dev/null | grep -E "(var/lib|etc/kubernetes)" | while read dir; do\n    if [ -d "$dir" ]; then\n        echo "Securing: $dir"\n        chmod -R 700 "$dir"\n        chown -R etcd:etcd "$dir" 2>/dev/null || true\n    fi\ndone\n\n\n# Restart kubelet\nsystemctl start kubelet 2>/dev/null || true\n\n\n# Wait for services to stabilize\nsleep 10\n\n\n# Final verification\nkube-bench run --targets master --check 1.1.11,1.1.12',
        checks:
          'etcd data directory permissions 700 or more restrictive?\netcd data directory owned by etcd:etcd?\nCIS checks 1.1.11 and 1.1.12 pass?',
        guide: {
          title: 'CIS / kube-bench',
          url: 'https://github.com/aquasecurity/kube-bench',
          keywords:
            'kube-bench targets master node; benchmark; remediation',
          cli: 'kube-bench --help\nkube-bench run --help\nsystemctl cat kubelet\nstat -c "%a %U:%G %n" /var/lib/etcd\n grep -- --data-dir /etc/kubernetes/manifests/etcd.yaml',
          tip: 'Đọc remediation thực tế, chỉ sửa FAIL theo đề. Xác định đúng service file và data-dir. Không chmod/chown bừa tất cả thư mục có chữ etcd, nhất là PKI. Nếu yêu cầu recursive: thư mục 700, file 600, đúng data-dir; kiểm tra etcd healthy.',
          memorize:
            'chmod 600 kubelet files; etcd:etcd; data-dir 700; --profiling=false.',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [
            ['etcd docs', 'https://etcd.io/docs/', 'Được phép'],
            [
              'Kubelet flags',
              'https://kubernetes.io/docs/reference/command-line-tools-reference/kubelet/',
              'Được phép',
            ],
          ],
          topic: 'cis',
          specific:
            'Không áp dụng phần alternative find / rồi chmod -R 700 của nguồn một cách mù quáng; chỉ sửa đúng etcd data-dir và verify. File dữ liệu không cần executable.',
        },
      },
    ],
  },
  {
    name: 'Mock 2',
    domainQuestions: {
      'cluster-setup': [2, 4, 10, 16],
      'cluster-hardening': [1, 3, 6, 7, 14, 15],
      'system-hardening': [5],
      'microservice-vulnerabilities': [9, 11, 12],
      'supply-chain': [13],
      'runtime-security': [8],
    },
    questions: [
      {
        n: 1,
        topics: ['Kubelet hardening', 'RBAC'],
        weight: '6/100',
        task: 'Harden the kubelet configuration on ssh cluster2-controlplane .\ns:\nModify the kubelet configuration to disable anonymous authentication.\nChange the authorization mode from AlwaysAllow (intentionally insecure for demonstration purposes) to Webhook.\nUtilize the admin kubeconfig located at /root/custom-config/admin.conf to remove the role kubelet-audit-role from the security-audit namespace.\nEnsure all security measures are properly implemented.\nThe kubelet configuration file is located at /var/lib/kubelet/config.yaml. Edit the kubelet configuration YAML file and utilize kubectl with the --kubeconfig flag.\nNote: A backup of the original secure configuration is available at /root/kubelet-config-backup.yaml for reference. Ensure that the kubelet is running before proceeding with the following questions.',
        solution:
          'Kubelet Hardening and RBAC Cleanup\nStep 1: Secure Kubelet Authentication\nSSH into the control plane of the cluster:\n\n\n  ssh cluster2-controlplane\nEdit the kubelet configuration file:\n\n\n  sudo vi /var/lib/kubelet/config.yaml\nLocate the authentication and authorization sections, then modify them as follows:\n\n\n  authentication:\n     anonymous:\n       enabled: false  # Change from true to false\n\n\n   authorization:\n     mode: Webhook     # Change from AlwaysAllow to Webhook\nRestart the kubelet service to apply the changes:\n\n\n  sudo systemctl daemon-reload\n   sudo systemctl restart kubelet\nStep 2: Remove Unnecessary Role\nDelete the role using the specified kubeconfig:\n\n\n  kubectl delete role kubelet-audit-role -n security-audit --kubeconfig=/root/custom-config/admin.conf\nStep 3: Verification\nVerify that anonymous access is blocked by executing the following command:\n\n\n  curl -k https://localhost:10250/metrics\nConfirm the deletion of the role:\n\n\n  kubectl get role kubelet-audit-role -n security-audit --kubeconfig=/root/custom-config/admin.conf\nRestoration from Backup\nIf you need to restore the configuration from a backup, run the following commands:\n\n\nsudo cp /root/kubelet-config-backup.yaml /var/lib/kubelet/config.yaml\nsudo systemctl daemon-reload\nsudo systemctl restart kubelet',
        checks:
          'Is anonymous kubelet authentication disabled?\nIs authorization mode set to Webhook?\nHas the kubelet-audit-role been deleted?',
        guide: {
          title: 'Kubelet auth',
          url: 'https://kubernetes.io/docs/reference/access-authn-authz/kubelet-authn-authz/',
          keywords:
            'Kubelet authentication authorization; anonymous enabled; Webhook',
          cli: 'systemctl cat kubelet\nkubectl config --help\ncurl -k -i https://localhost:10250/metrics\njournalctl -u kubelet -n 50',
          tip: 'Đúng SSH host; giữ cấu hình auth webhook khác; restart kubelet. Nếu đề yêu cầu explicit kubeconfig, kiểm tra env KUBECONFIG và ~/.kube/config, không xóa admin.conf.',
          memorize:
            'authentication.anonymous.enabled: false; authorization.mode: Webhook; --kubeconfig=FILE.',
          status: 'Được phép',
          extra: [],
          topic: 'kubelet',
        },
      },
      {
        n: 2,
        topics: ['Checksum Verification', 'Supply Chain Security'],
        weight: '10/100',
        task: 'Please exit from cluster2-controlplane and ensure that you are in cluster1-controlplane for the subsequent question.\nThree binary packages have been placed in /root/binary-verification/, with only one being authentic.\ns:\nReview the official checksum in official-checksum.sha256.\nVerify each binary package (v1.tar, v2.tar, v3.tar) against the official checksum.\nDetermine which binary package is authentic.\nComplete the verification report template at /root/binary-verification-report.txt (fill in the value after each colon):\nOFFICIAL CHECKSUM: the checksum value from official-checksum.sha256\nv1.tar:, v2.tar:, v3.tar: the actual sha256 checksum of that file, followed by AUTHENTIC or TAMPERED\nAUTHENTIC BINARY (FILE NAME vX.tar): the file name of the authentic binary\nExample of a filled-in line: v1.tar: <sha256 of v1.tar> TAMPERED\nBinary packages to verify:\nv1.tar\nv2.tar\nv3.tar',
        solution:
          'Binary Verification Solution\nStep 0: Back to cluster1-controlplane\n\n\ncluster2-controlplane ~ ➜  exit\nlogout\nConnection to cluster2-controlplane closed.\ncluster1-controlplane ~ ➜ \nStep 1: Check the Official Checksum\n\n\ncd /root/binary-verification\ncat official-checksum.sha256\nStep 2: Calculate Checksums for Each Binary\n\n\n# Calculate checksum for v1.tar\nsha256sum v1.tar\n\n\n# Calculate checksum for v2.tar\nsha256sum v2.tar\n\n\n# Calculate checksum for v3.tar\nsha256sum v3.tar\nStep 3: Compare and Complete the Report\nEdit the report template:\n\n\nvi /root/binary-verification-report.txt\nFill in the following details:\nOFFICIAL CHECKSUM: 8739dd0797f162c7d8b87c4d3213d074f91d9cbf0bdf4cba73afa0b5becb075c\nv1.tar: 9a0b036a9b0885a7521bc63c65a7baf2ce63c52ca1c86c56ff101e07762be334\nv2.tar: 8739dd0797f162c7d8b87c4d3213d074f91d9cbf0bdf4cba73afa0b5becb075c\nv3.tar: 9431b841b7d5201ea6687ebbba02f78ed3854613bd307fca32d871c0004f7469\nAUTHENTIC BINARY: v2.tar\nThe checksums are different in every lab (the tar files are created when the lab starts), so use the values sha256sum shows in your lab.\nExample Completed Report:\n\n\nKubernetes Binary Verification Report\n====================================\nFri Oct  3 07:26:17 AM EDT 2025\n\n\nOFFICIAL CHECKSUM: 8739dd0797f162c7d8b87c4d3213d074f91d9cbf0bdf4cba73afa0b5becb075c  correct-binary.tar\n\n\nVERIFICATION RESULTS:\nv1.tar: 9a0b036a9b0885a7521bc63c65a7baf2ce63c52ca1c86c56ff101e07762be334 TAMPERED\nv2.tar: 8739dd0797f162c7d8b87c4d3213d074f91d9cbf0bdf4cba73afa0b5becb075c AUTHENTIC\nv3.tar: 9431b841b7d5201ea6687ebbba02f78ed3854613bd307fca32d871c0004f7469 TAMPERED\n\n\nAUTHENTIC BINARY (FILE NAME vX.tar): v2.tar',
        checks:
          'Is the authentic binary correctly identified as v2.tar?\nIs v2.tar checksum documented correctly?\nIs the official checksum documented correctly?\nIs v1.tar checksum documented correctly?\nIs v3.tar checksum documented correctly?',
        guide: {
          title: 'SHA256 verification',
          url: 'https://www.gnu.org/software/coreutils/manual/html_node/sha2-utilities.html',
          keywords: 'sha256sum check checksum',
          cli: 'sha256sum --help\nman sha256sum\nsha256sum v1.tar v2.tar v3.tar',
          tip: 'So sánh hash thực tế với checksum chính thức; không dùng hash ví dụ. Giữ đúng template và AUTHENTIC/TAMPERED.',
          memorize:
            'sha256sum FILE; sha256sum -c CHECKSUMFILE khi đúng format.',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [],
          topic: 'checksum',
        },
      },
      {
        n: 3,
        topics: ['ServiceAccount token', 'ServiceAccount', 'RBAC', 'RoleBinding', 'Pod hardening'],
        weight: '6/100',
        task: 'The service-account-audit namespace contains an overprivileged service account named overprivileged-sa and an insecure deployment called insecure-app.\ns:\nCreate all new resources in the service-account-audit namespace\nCreate a new secure service account named restricted-sa, ensuring that automatic token mounting is disabled.\nCreate a minimal RBAC Role named restricted-role that permits only get and list operations on pods.\nCreate a RoleBinding named restricted-binding to bind the restricted-role to the restricted-sa service account.\nModify the existing deployment insecure-app to utilize the restricted-sa service account, incorporating a security context.\nRequirements for the deployment modification:\nUse the restricted-sa service account.\nDisable automatic token mounting.\nConfigure the container-level security context with runAsNonRoot: true and runAsUser: 101.\nDisable privilege escalation.\nDrop all Linux capabilities.\nDo not modify the existing overprivileged-sa.',
        solution:
          'Service Account Security Hardening Solution\nStep 1: Create the Secure Service Account\nBegin by creating and applying the restricted-sa.yaml configuration file:\n\n\napiVersion: v1\nkind: ServiceAccount\nmetadata:\n  name: restricted-sa\n  namespace: service-account-audit\nautomountServiceAccountToken: false\nStep 2: Create the Minimal Role\nNext, create and apply the restricted-role.yaml configuration file:\n\n\napiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata:\n  name: restricted-role\n  namespace: service-account-audit\nrules:\n- apiGroups: [""]\n  resources: ["pods"]\n  verbs: ["get", "list"]\nStep 3: Bind the Role to the Service Account\nNow, create and apply the restricted-binding.yaml configuration file:\n\n\napiVersion: rbac.authorization.k8s.io/v1\nkind: RoleBinding\nmetadata:\n  name: restricted-binding\n  namespace: service-account-audit\nroleRef:\n  apiGroup: rbac.authorization.k8s.io\n  kind: Role\n  name: restricted-role\nsubjects:\n- kind: ServiceAccount\n  name: restricted-sa\n  namespace: service-account-audit\nStep 4: Modify the Existing Deployment\n\n\nkubectl edit deployment insecure-app -n service-account-audit\nEnsure to add the following sections to the deployment specification:\n\n\nspec:\n  template:\n    spec:\n      serviceAccountName: restricted-sa\n      automountServiceAccountToken: false\n      containers:\n      - name: app\n        securityContext:\n          runAsNonRoot: true\n          runAsUser: 101  # nginx user in unprivileged image\n          allowPrivilegeEscalation: false\n          capabilities:\n            drop:\n            - ALL\nAlternative one-command approach:\n\n\nkubectl patch deployment insecure-app -n service-account-audit --type=\'strategic\' --patch=\'\nspec:\n  template:\n    spec:\n      serviceAccountName: restricted-sa\n      automountServiceAccountToken: false\n      containers:\n      - name: app\n        image: nginxinc/nginx-unprivileged:1.25-alpine\n        securityContext:\n          runAsNonRoot: true\n          runAsUser: 101\n          allowPrivilegeEscalation: false\n          capabilities:\n            drop:\n            - ALL\n\'\nVerification Steps\nTo verify your changes, execute the following commands:\n\n\n# Check the service account\nkubectl get sa restricted-sa -n service-account-audit -o yaml\n\n\n# Check the deployment is running\nkubectl get deployment insecure-app -n service-account-audit\n\n\n# Check pods are running (not crashlooping)\nkubectl get pods -n service-account-audit -l app=insecure-app\n\n\n# Check the deployment security settings\nkubectl get deployment insecure-app -n service-account-audit -o yaml | grep -A10 "securityContext"\n\n\n# Check permissions\nkubectl auth can-i create pods --as=system:serviceaccount:service-account-audit:restricted-sa\n\n\n# Verify non-root execution\nkubectl get pod -n service-account-audit -l app=insecure-app -o jsonpath=\'{.items[0].spec.containers[0].securityContext.runAsUser}\'',
        checks:
          'Is automountServiceAccountToken disabled on the service account?\nDoes the restricted role only have get and list permissions on pods?\nCan restricted-sa get and list pods (RoleBinding works) but not create/delete pods or read secrets?\nIs the deployment using the restricted service account?\nIs the deployment using security context with runAsNonRoot?\nIs automatic token mounting disabled?\nIs the deployment running successfully with pods ready?\nDoes the container run as UID 101 with privilege escalation disabled and all capabilities dropped?',
        guide: {
          title: 'ServiceAccount / Projected volume',
          url: 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/',
          keywords:
            'automountServiceAccountToken; serviceAccountToken projected volume',
          cli: 'kubectl explain pod.spec.automountServiceAccountToken\nkubectl explain pod.spec.volumes.projected.sources.serviceAccountToken\nkubectl create sa --help',
          tip: 'Pod-level automount ghi đè SA. Khi recreate từ live YAML, bỏ token volume tự sinh nếu không muốn mount. Nếu đề yêu cầu projected token thì khai báo thủ công; audience phải phù hợp bên nhận. Với bài chỉ disable token, không thêm projected token mới.',
          memorize:
            'automountServiceAccountToken: false; serviceAccountName; projected.sources.serviceAccountToken.path.',
          status: 'Được phép',
          extra: [
            [
              'Projected volumes',
              'https://kubernetes.io/docs/concepts/storage/projected-volumes/',
              'Được phép',
            ],
          ],
          topic: 'sa',
        },
      },
      {
        n: 4,
        topics: ['NetworkPolicy', 'DNS', 'Metadata Service Access'],
        weight: '4/100',
        task: 'Secure pods in the node-security namespace by preventing access to the node metadata service (169.254.169.254).\ns:\nCreate a NetworkPolicy named block-metadata-access that blocks all egress traffic to the metadata service IP\nEnsure the policy allows all other egress traffic\nTest that metadata access is blocked while maintaining DNS functionality\nNote: A test deployment metadata-test-pod is already running in the namespace for validation.',
        solution:
          "Node Metadata Protection Solution\nStep 1: Create the NetworkPolicy\nCreate and apply a NetworkPolicy that blocks metadata access:\n\n\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata:\n  name: block-metadata-access\n  namespace: node-security\nspec:\n  podSelector: {}\n  policyTypes:\n  - Egress\n  egress:\n  - to:\n    - ipBlock:\n        cidr: 0.0.0.0/0\n        except:\n        - 169.254.169.254/32\nApply it:\n\n\nkubectl apply -f - <<EOF\n[above yaml content]\nEOF\nStep 2: Verify the NetworkPolicy\n\n\n# Check the policy was created\nkubectl get networkpolicy -n node-security\n\n\n# Verify it blocks the correct IP\nkubectl get networkpolicy block-metadata-access -n node-security -o yaml\nStep 3: Test the Protection\n\n\n# Test metadata access is blocked\nkubectl exec -n node-security deploy/metadata-test-pod -- sh -c \\\n  \"curl -s --connect-timeout 2 http://169.254.169.254/latest/meta-data/ && echo 'ACCESSIBLE' || echo 'BLOCKED'\"\n\n\n# Test DNS still works\nkubectl exec -n node-security deploy/metadata-test-pod -- sh -c \\\n  \"nslookup kubernetes.default.svc.cluster.local && echo 'DNS WORKS' || echo 'DNS BROKEN'\"",
        checks:
          'Is the metadata blocking NetworkPolicy created?\nDoes the NetworkPolicy allow all egress (0.0.0.0/0) except the metadata service IP?\nDoes the policy select the metadata-test pods and restrict their egress?\nIs DNS functionality maintained?',
        guide: {
          title: 'NetworkPolicy',
          url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
          keywords:
            'Network Policies; namespaceSelector podSelector; ipBlock except; default deny',
          cli: 'kubectl explain networkpolicy.spec.ingress.from\nkubectl explain networkpolicy.spec.egress.to\nkubectl explain networkpolicy.spec.egress.ports\nkubectl get pods -A --show-labels',
          tip: 'Một peer có cả hai selector = AND; hai phần tử list = OR. Policy additive; ipBlock except không phải explicit deny và có thể bị policy khác allow. Kiểm tra CNI, DNS TCP/UDP, IPv6 nếu cần.',
          memorize:
            'podSelector đích; policyTypes; ingress/from hoặc egress/to; ports cùng cấp from/to.',
          status: 'Được phép',
          extra: [],
          topic: 'net',
        },
      },
      {
        n: 5,
        topics: ['Docker daemon'],
        weight: '4/100',
        task: 'You are setting up a new Kubernetes cluster and need to secure Docker as part of the cluster setup.\nEnsure that docker runs under the "root" group and that no external TCP connections are allowed to the docker daemon.\nEnsure the configuration is persistent across restarts.\nBackup of the original Docker configuration is available at /etc/docker/daemon.json.backup. Docker service must remain running for container operations in subsequent questions.',
        solution:
          'Change the ownership of the docker file:\n\n\nsudo chown root:root /var/run/docker.sock\nThen add --group=root to the ExecStart of docker systemd file:\n\n\nsudo systemctl edit docker\n\n\n\n\n[Service]\nExecStart=\nExecStart=/usr/bin/dockerd --group=root\nThen reload the docker daemon:\n\n\nsudo systemctl daemon-reexec \nsudo systemctl daemon-reload \nsudo systemctl restart docker\nTo remove the TCP external connections, modify the /etc/docker/daemon.json to remove the tcp section so that the file looks like this:\n\n\n{\n  "hosts": ["unix:///var/run/docker.sock"]\n}\nThen restart docker again.',
        checks:
          'Is docker configured (persistently) to run with the root group, and is the socket owned by root:root?\nIs docker running with no TCP listener and no tcp:// host configured?',
        guide: {
          title: 'Docker daemon hardening',
          url: 'https://docs.docker.com/engine/daemon/remote-access/',
          keywords: 'dockerd group hosts; systemd drop-in; unix socket',
          cli: 'dockerd --help | grep -E "group|host"\nsystemctl cat docker\nman systemctl\nss -lntp\nstat /var/run/docker.sock',
          tip: 'Tránh khai báo hosts cả daemon.json và -H trong ExecStart (Docker có thể fail). Giữ flags khác cần thiết; sửa một nơi, kiểm tra docker.socket/FD activation. Backup và kiểm tra docker info sau restart.',
          memorize:
            '--group=root; unix:///var/run/docker.sock; root:root; systemctl daemon-reload/restart.',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [],
          topic: 'docker',
        },
      },
      {
        n: 6,
        topics: ['Controller Manager', 'RBAC', 'ClusterRole'],
        weight: '8/100',
        task: "SSH into the cluster2-controlplane to address the following tasks:\nConfigure the kube-controller-manager to use the --use-service-account-credentials flag.\nSet the --terminated-pod-gc-threshold to 50.\nThe admin kubeconfig file for this cluster is located at:\n/root/controller-config/admin.conf\nAdditionally, please utilize this kubeconfig file to delete the cluster role named 'legacy-cluster-role'.\nConfirm kube-controller-manager returns to Runningbefore continuing\nThe backup of the original kube-controller-manager configuration is located at /tmp/kube-controller-manager-bak.yaml.",
        solution:
          'Secure Controller Manager and ClusterRole Cleanup\nObjective\nConfigure kube-controller-manager security and clean up potentially dangerous cluster roles.\nStep-by-Step Instructions\n1. SSH to the cluster2-controlplane\n\n\nssh cluster2-controlplane\n2. Configure Controller Manager Security\nOpen the controller manager manifest by executing the following command:\n\n\nsudo nano /etc/kubernetes/manifests/kube-controller-manager.yaml\nLocate the command section and add or verify the following flags:\n\n\nspec:\n  containers:\n  - command:\n    - kube-controller-manager\n    - --use-service-account-credentials=true\n    - --terminated-pod-gc-threshold=50\n    # ... other existing flags\nSave the changes and exit the file. The kubelet will automatically restart the controller manager.\n3. Verify Controller Manager Restart\nEnsure that the controller manager pod is currently running by using the command:\n\n\nkubectl get pods -n kube-system | grep controller-manager\n4. Delete the Dangerous ClusterRole\nUtilize the admin kubeconfig to remove the overly permissive cluster role by executing:\n\n\nkubectl delete clusterrole legacy-cluster-role --kubeconfig=/root/controller-config/admin.conf\nVerify that the cluster role has been successfully deleted:\n\n\nkubectl get clusterrole legacy-cluster-role --kubeconfig=/root/controller-config/admin.conf\nThis command should return "Error from server (NotFound)".\n5. Security Verification\nCheck that the controller manager is utilizing the new security settings by running:\n\n\nkubectl get pods -n kube-system -l component=kube-controller-manager -o yaml --kubeconfig=/root/controller-config/admin.conf | grep -A20 "command"',
        checks:
          'Is kube-controller-manager running with --use-service-account-credentials?\nIs kube-controller-manager running with --terminated-pod-gc-threshold=50?\nWas the legacy-cluster-role successfully deleted?\nIs kubelet still running after changes?',
        guide: {
          title: 'Controller Manager',
          url: 'https://kubernetes.io/docs/reference/command-line-tools-reference/kube-controller-manager/',
          keywords:
            'use-service-account-credentials; terminated-pod-gc-threshold; profiling',
          cli: 'grep -n -E "credentials|gc-threshold" /etc/kubernetes/manifests/kube-controller-manager.yaml\ncrictl ps -a --name kube-controller-manager',
          tip: 'Sửa đúng node; backup ngoài manifests; giữ flags hiện có; verify static Pod và dùng kubeconfig đúng cluster.',
          memorize:
            '--use-service-account-credentials=true; --terminated-pod-gc-threshold=50.',
          status: 'Được phép',
          extra: [],
          topic: 'controller',
        },
      },
      {
        n: 7,
        topics: ['RBAC', 'RoleBinding'],
        weight: '8/100',
        task: "Please exit from cluster2-controlplane and ensure that you are in cluster1-controlplane for the subsequent question.\nMaria is a database administrator who requires varying levels of access across multiple database namespaces.\nIn the production-db namespace, she must have:\nFull access to all resources (get, list, create, update, delete, patch)\nIn the staging-db namespace, her access should be:\nRead-only for pods and services\nNo access to secrets or configmaps\nIn the backup-db' namespace, she should be granted:\nGet and list permissions for persistentvolumeclaims only\nNo access to any other resources\nThe current RBAC configuration is overly permissive. Please update the permissions to align with the principle of least privilege while retaining the same resource names.",
        solution:
          'Database Administrator RBAC Restriction\nObjective\nImplement a least privilege Role-Based Access Control (RBAC) strategy for Database Administrator Maria across multiple namespaces, ensuring varying access levels.\nStep-by-Step Solution\n1. Review the Current RBAC Configuration\nBegin by examining the existing roles and role bindings:\n\n\n# Retrieve roles in all database namespaces\nkubectl get role -n production-db\nkubectl get role -n staging-db  \nkubectl get role -n backup-db\n\n\n# Retrieve role bindings\nkubectl get rolebinding -n production-db\nkubectl get rolebinding -n staging-db\nkubectl get rolebinding -n backup-db\n\n\n# View current role permissions\nkubectl get role db-admin-role -n production-db -o yaml\nkubectl get role db-admin-role -n staging-db -o yaml\nkubectl get role db-admin-role -n backup-db -o yaml\n2. Update the Production Database Role\nThe production role must permit full access. Maintain its current state or ensure it is configured as follows:\n\n\nkubectl apply -n production-db -f - <<EOF\napiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata:\n  name: db-admin-role\nrules:\n- apiGroups: ["*"]\n  resources: ["*"]\n  verbs: ["*"]\nEOF\n3. Update the Staging Database Role\nThe staging environment should provide read-only access to pods and services, excluding secrets and config maps:\n\n\nkubectl apply -n staging-db -f - <<EOF\napiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata:\n  name: db-admin-role\nrules:\n- apiGroups: [""]\n  resources: ["pods", "services"]\n  verbs: ["get", "list", "watch"]\nEOF\n4. Update the Backup Database Role\nThe backup environment should only allow read access to persistent volume claims:\n\n\nkubectl apply -n backup-db -f - <<EOF\napiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata:\n  name: db-admin-role\nrules:\n- apiGroups: [""]\n  resources: ["persistentvolumeclaims"]\n  verbs: ["get", "list"]\nEOF\n5. Verify the Role Changes\nTest Maria\'s permissions in each namespace:\n\n\n# Production - should have full access\nkubectl auth can-i create pods --as=maria -n production-db\nkubectl auth can-i delete secrets --as=maria -n production-db\n\n\n# Staging - should have read-only access to pods/services, no secrets\nkubectl auth can-i get pods --as=maria -n staging-db\nkubectl auth can-i create pods --as=maria -n staging-db\nkubectl auth can-i get secrets --as=maria -n staging-db\n\n\n# Backup - should only have read access to PVC\nkubectl auth can-i get persistentvolumeclaims --as=maria -n backup-db\nkubectl auth can-i create persistentvolumeclaims --as=maria -n backup-db\nkubectl auth can-i get pods --as=maria -n backup-db',
        checks:
          'Does maria have full access in production-db?\nDoes maria have read-only access to pods and services in staging-db?\nIs maria denied access to secrets and configmaps in staging-db?\nDoes maria have read-only PVC access in backup-db?\nIs maria denied access to other resources (pods, secrets) in backup-db?',
        guide: {
          title: 'RBAC',
          url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
          keywords:
            'Using RBAC Authorization; RoleBinding; kubectl auth can-i',
          cli: 'kubectl auth can-i --help\nkubectl create role --help\nkubectl create rolebinding --help\nkubectl get rolebinding -A -o wide\nkubectl get clusterrolebinding -o wide',
          tip: 'RBAC additive, không có deny; kiểm tra group bindings. roleRef immutable; rules sửa được. pods không bao gồm pods/exec. Quyền tạo binding không tự cho phép bind cluster-admin nếu thiếu bind hoặc quyền tương ứng.',
          memorize:
            'apiGroups: [""] cho pods/secrets/configmaps; --as=USER; --as=system:serviceaccount:NS:SA.',
          status: 'Được phép',
          extra: [],
          topic: 'rbac',
          specific:
            'Production: đề liệt kê get/list/create/update/delete/patch; wildcard verbs trong nguồn rộng hơn danh sách. Nếu yêu cầu đúng sáu verbs, khai báo tường minh.',
        },
      },
      {
        n: 8,
        topics: ['Pod hardening', 'Read-Only Filesystem'],
        weight: '8/100',
        task: 'A deployment named log-aggregator in the secure-logging namespace is currently vulnerable to runtime tampering because its container uses a writable root filesystem. This could allow an attacker to modify application binaries or configuration files if the container is compromised.\nThe application requires write access only to the following specific directories for its normal operation:\n/var/log/application (for application logs)\n/tmp (for temporary processing files)\n/var/cache (for cached data)\n/var/run (for nginx runtime files like PID)\nYour objective is to:\nHarden the deployment by configuring its container to use a read-only root filesystem\nPreserve application functionality by ensuring it can still write to the required directories listed above\nVerify the solution by confirming the pod runs successfully and the logging service remains operational\nMake the necessary changes to the deployment and validate that the application works correctly under the new security constraints.',
        solution:
          'Read-Only Root Filesystem Solution for Logging Service\nObjective: Enable a read-only root filesystem while ensuring the logging service maintains full functionality.\nStep 1: Patch the deployment to enable readOnlyRootFilesystem:\n\n\nkubectl patch deployment log-aggregator -n secure-logging -p \'{\n  "spec": {\n    "template": {\n      "spec": {\n        "containers": [\n          {\n            "name": "log-container",\n            "securityContext": {\n              "readOnlyRootFilesystem": true\n            }\n          }\n        ]\n      }\n    }\n  }\n}\'\nStep 2: Wait for the rollout to complete:\n\n\nkubectl rollout status deployment/log-aggregator -n secure-logging\nStep 3: Test writable directories:\n\n\n# Expected to succeed - writing to mounted volumes\nkubectl exec -n secure-logging <pod-name> -- sh -c "echo \'test\' > /tmp/testfile"\nkubectl exec -n secure-logging <pod-name> -- sh -c "echo \'log\' > /var/log/application/test.log"\nkubectl exec -n secure-logging <pod-name> -- sh -c "echo \'cache\' > /var/cache/test.cache"\n\n\n# Expected to fail - writing to root filesystem  \nkubectl exec -n secure-logging <pod-name> -- sh -c "echo \'fail\' > /etc/testfile"\nStep 4: Test application functionality:\n\n\nkubectl exec -n secure-logging <pod-name> -- sh -c "ls -la /var/log/application/"',
        checks:
          'Is readOnlyRootFilesystem set to true?\nAre all log-aggregator pods updated and ready with the read-only root filesystem?\nIs the root filesystem actually read-only?\nCan the application still write to /var/log/application, /tmp, /var/cache and /var/run?',
        guide: {
          title: 'SecurityContext',
          url: 'https://kubernetes.io/docs/tasks/configure-pod-container/security-context/',
          keywords:
            'Configure a Security Context; readOnlyRootFilesystem; capabilities; runAsUser',
          cli: 'kubectl explain pod.spec.securityContext\nkubectl explain pod.spec.containers.securityContext\nkubectl rollout status deploy/NAME -n NS',
          tip: 'runAsUser có thể đặt Pod/container; container override Pod. readOnlyRootFilesystem và allowPrivilegeEscalation chỉ ở container. Giữ writable mounts cần thiết, kiểm tra mọi container/init container.',
          memorize:
            'runAsUser, runAsGroup, runAsNonRoot, capabilities.drop: [ALL], allowPrivilegeEscalation: false, readOnlyRootFilesystem: true.',
          status: 'Được phép',
          extra: [],
          topic: 'sc',
        },
      },
      {
        n: 9,
        topics: ['Pod Security Standards', 'Pod hardening', 'Seccomp'],
        weight: '8/100',
        task: 'A deployment named api-server is running in the namespace production. The deployment pods are failing to start.\nIdentify the issue causing the pods to fail, and then fix the deployment.',
        solution:
          "Solution: Troubleshooting Deployment Failure\nStep-by-Step Troubleshooting\nStep 1: Check Current Deployment Status\n\n\nkubectl get deployment api-server -n production\nkubectl get pods -n production -l app=api-server\nObservation: No pods have been created, and the deployment shows 0/2 replicas.\nStep 2: Check Deployment Events and Conditions\n\n\nkubectl describe deployment api-server -n production\nCritical Finding: Deployment events indicate Pod Security violations that are preventing pod creation.\nStep 3: Analyze the Exact Security Violations\nTo identify the specific violations, review the deployment YAML:\n\n\nkubectl get deployment api-server -n production -o yaml\nViolations Identified:\nprivileged: true\nrunAsNonRoot: false\nrunAsUser: 0 and runAsGroup: 0 (root user)\nCapabilities added: NET_ADMIN, SYS_TIME\nMissing allowPrivilegeEscalation: false\nMissing seccompProfile\nStep 4: Delete and Recreate the Deployment with Correct Settings\nThe easiest approach is to delete the broken deployment and recreate it with the correct security context:\n\n\n# Delete the broken deployment\nkubectl delete deployment api-server -n production\n\n\n# Create a new deployment with correct security settings\nkubectl apply -f - <<EOF\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: api-server\n  namespace: production\n  labels:\n    app: api-server\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: api-server\n  template:\n    metadata:\n      labels:\n        app: api-server\n    spec:\n      securityContext:\n        runAsNonRoot: true\n        runAsUser: 101\n        runAsGroup: 101\n        seccompProfile:\n          type: RuntimeDefault\n      containers:\n      - name: api\n        image: nginxinc/nginx-unprivileged:1.25.3-alpine\n        ports:\n        - containerPort: 8080\n        securityContext:\n          runAsNonRoot: true\n          runAsUser: 101\n          privileged: false\n          allowPrivilegeEscalation: false\n          capabilities:\n            drop:\n            - ALL\nEOF\nStep 5: Monitor the Rollout\n\n\n# Observe the rollout progress\nkubectl rollout status deployment/api-server -n production --watch\n\n\n# Check if new pods are being created\nkubectl get pods -n production -w\nStep 6: Verify the Fix Worked\n\n\n# Check deployment status\nkubectl get deployment api-server -n production\n\n\n# Check pod status\nkubectl get pods -n production -l app=api-server\n\n\n# Verify the security context is accurate\nkubectl get pod -n production -l app=api-server -o jsonpath='{.items[0].spec.containers[0].securityContext}'\n\n\n# Review pod logs to ensure nginx is running\nkubectl logs -n production -l app=api-server --tail=10",
        checks:
          'Is the deployment replica running?\nIs the pod in Running state?\nIs the container running without privileged access?\nDoes the production namespace still enforce the restricted Pod Security Standard?',
        guide: {
          title: 'Pod Security Admission',
          url: 'https://kubernetes.io/docs/concepts/security/pod-security-standards/',
          keywords:
            'Pod Security Standards restricted; enforce baseline; Pod Security Admission',
          cli: 'kubectl describe rs -n NAMESPACE\nkubectl get ns --show-labels\nkubectl explain pod.spec.containers.securityContext',
          tip: 'PSA không xóa Pod cũ. Nếu yêu cầu Pod chạy, sửa template theo FailedCreate; nếu yêu cầu từ chối, label rồi xóa Pod, không xóa RS. runAsNonRoot không tự chọn UID; kiểm tra image nếu vẫn lỗi.',
          memorize:
            'restricted: runAsNonRoot, seccomp RuntimeDefault, drop ALL, allowPrivilegeEscalation false; baseline cấm hostPath.',
          status: 'Được phép',
          extra: [
            [
              'Namespace labels',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/',
              'Được phép',
            ],
            [
              'Cluster defaults',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-admission-controller/',
              'Được phép',
            ],
          ],
          topic: 'psa',
          specific:
            'Ưu tiên sửa Deployment hiện có, giữ replicas/image/selector nếu không cần thay. Nguồn recreate với replicas=1 và image ví dụ, có thể thay đổi ngoài yêu cầu.',
        },
      },
      {
        n: 10,
        topics: ['Ingress', 'TLS Secret', 'HTTPS Redirect', 'Path Rewrite'],
        weight: '4/100',
        task: 'In the galaxy namespace, a deployment starship-api is exposed by a service of the same name.\nCreate an ingress resource named starship-ingress to route incoming traffic to the workload on path /api.\nthe backend serves its content at /, so the ingress must rewrite the request path accordingly\nUse the hostname starship.company.com for the Ingress rules.\nUtilize the TLS certificate stored in the secret starship-tls in the galaxy namespace to enable TLS traffic on that ingress resource.\nThe ingress should redirect all HTTP traffic to HTTPS.',
        solution:
          'The following steps outline the correct procedure:\nVerify the existence of the "galaxy" namespace:\n\n\n  cluster1-controlplane ~ ➜   k get ns galaxy\n   NAME     STATUS   AGE\n   galaxy   Active   8m35s\nCheck the deployments within the "galaxy" namespace:\n\n\n  cluster1-controlplane ~ ➜   k get deployments.apps -n galaxy\n   NAME           READY   UP-TO-DATE   AVAILABLE   AGE\n   starship-api   2/2     2            2           8m38s\nDescribe the deployment of "starship-api":\n\n\n  cluster1-controlplane ~ ➜  k describe deployment starship-api -n galaxy\n   Name:                   starship-api\n   Namespace:              galaxy\n   CreationTimestamp:      Mon, 06 Oct 2025 02:39:47 -0400\n   Labels:                 <none>\n   Annotations:            deployment.kubernetes.io/revision: 1\n   Selector:               app=starship-api\n   Replicas:               2 desired | 2 updated | 2 total | 2 available | 0 unavailable\n   StrategyType:           RollingUpdate\n   MinReadySeconds:        0\n   RollingUpdateStrategy:  25% max unavailable, 25% max surge\n   Pod Template:\n     Labels:  app=starship-api\n     Containers:\n      webapp:\n       Image:         nginx:alpine\n       Port:          80/TCP\n       Host Port:     0/TCP\n       Environment:   <none>\n       Mounts:        <none>\n     Volumes:         <none>\n     Node-Selectors:  <none>\n     Tolerations:     <none>\n   Conditions:\n     Type           Status  Reason\n     ----           ------  ------\n     Available      True    MinimumReplicasAvailable\n     Progressing    True    NewReplicaSetAvailable\n   OldReplicaSets:  <none>\n   NewReplicaSet:   starship-api-55b56dc767 (2/2 replicas created)\n   Events:\n     Type    Reason             Age    From                   Message\n     ----    ------             ----   ----                   -------\n     Normal  ScalingReplicaSet  8m44s  deployment-controller  Scaled up replica set starship-api-55b56dc767 from 0 to 2\n4.Create the Ingress :\n\n\n  apiVersion: networking.k8s.io/v1\n   kind: Ingress\n   metadata:\n     name: starship-ingress\n     namespace: galaxy\n     annotations:\n       nginx.ingress.kubernetes.io/ssl-redirect: "true"\n       nginx.ingress.kubernetes.io/rewrite-target: /\n   spec:\n     ingressClassName: nginx\n     tls:\n       - hosts:\n           - starship.company.com\n         secretName: starship-tls\n     rules:\n       - host: starship.company.com\n         http:\n           paths:\n             - path: /api\n               pathType: Prefix\n               backend:\n                 service:\n                   name: starship-api\n                   port:\n                     number: 80\nCheck the ingress controller service in the "traefik" namespace:\nNote: The ingress controller in this cluster is Traefik (Kubernetes Ingress NGINX provider); it serves the nginx IngressClass and understands nginx.ingress.kubernetes.io annotations.\n\n\n  cluster1-controlplane ~ ➜  kubectl get svc -n traefik\n   NAME      TYPE           CLUSTER-IP     EXTERNAL-IP   PORT(S)                      AGE\n   traefik   LoadBalancer   172.20.96.68   <pending>     80:32746/TCP,443:31685/TCP   9m6s\nUpdate the /etc/hosts file with the following line:\n\n\n  cluster1-controlplane ~ ➜  echo "172.20.96.68 starship.company.com" | sudo tee -a /etc/hosts\n   172.20.96.68 starship.company.com\nFinally, test the Ingress by executing the following command:\n\n\n  cluster1-controlplane ~ ➜  curl -k https://starship.company.com/api\nThe expected output should display a welcome page from nginx, indicating that the nginx web server is successfully installed and operational.',
        checks:
          'Is the ingress resource correctly created?\nHas the ingress TLS secret been attached?\nDoes the ingress route to the correct path and port?\nIs curl working for the HTTPS connection via the ingress?',
        guide: {
          title: 'Ingress TLS',
          url: 'https://kubernetes.io/docs/concepts/services-networking/ingress/#tls',
          keywords:
            'Ingress TLS; ingressClassName; kubectl create ingress; rewrite-target; ssl-redirect',
          cli: 'kubectl create ingress --help\nkubectl explain ingress.spec.tls\nkubectl get svc -n traefik\nkubectl get svc -n space',
          tip: 'Dùng Service port, không phải targetPort. Đề 1 dùng CLUSTER-IP, đề 2/3 dùng EXTERNAL-IP thực tế (có thể là spec.externalIPs). Nếu test NodePort dùng IP node và curl --resolve để đúng SNI. Annotation redirect không tự bật TLS.',
          memorize:
            '--rule="HOST/=SERVICE:PORT,tls=SECRET"; secret cùng namespace; pathType Prefix.',
          status: 'Được phép',
          extra: [
            [
              'NGINX annotations',
              'https://kubernetes.github.io/ingress-nginx/user-guide/nginx-configuration/annotations/',
              'Được phép',
            ],
          ],
          topic: 'ing',
        },
      },
      {
        n: 11,
        topics: ['TLS Secret', 'Kubernetes Secrets', 'Secret Volume', 'ServiceAccount', 'RBAC', 'RoleBinding', 'Pod hardening'],
        weight: '8/100',
        task: 'In the namespace vault, you need to implement secure secret management for the deployment secure-app.\ns:\nCreate a TLS secret named app-tls using:\nCertificate: /root/app-cert.crt\nPrivate key: /root/app-key.key\nMount the secret securely in the deployment secure-app:\nVolume name: tls-secret-volume\nMount path: /etc/app/tls\nSet file permissions to 0400 (read-only by owner)\nCreate a ServiceAccount named secure-sa for the deployment\nCreate RBAC resources to:\nCreate a Role named secret-access that allows only get and list operations on secrets in the vault namespace\nCreate a RoleBinding named secret-access-binding to bind the Role to the ServiceAccount\nAdd the label app: secure-app to both the Role and RoleBinding\nUpdate the deployment to use the ServiceAccount and security context:\nConfigure the container-level security context for all containers to:\nRun as non-root user (UID 1001)\nSet allowPrivilegeEscalation: false',
        solution:
          "Step-by-Step Solution\nCreate the TLS Secret\n\n\n  # Create the TLS secret using the provided certificate and key\n   kubectl create secret tls app-tls \\\n     --cert=/root/app-cert.crt \\\n     --key=/root/app-key.key \\\n     -n vault\nCreate the ServiceAccount\n\n\n  # Create a dedicated ServiceAccount for the deployment\n   kubectl create serviceaccount secure-sa -n vault\nCreate RBAC Resources\nCreate Role for secret access in the vault namespace:\n\n\ncat <<EOF | kubectl apply -f -\napiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata:\n  name: secret-access\n  namespace: vault\n  labels:\n    app: secure-app\nrules:\n- apiGroups: [\"\"]\n  resources: [\"secrets\"]\n  verbs: [\"get\", \"list\"]\nEOF\nCreate RoleBinding to link ServiceAccount to Role:\n\n\ncat <<EOF | kubectl apply -f -\napiVersion: rbac.authorization.k8s.io/v1\nkind: RoleBinding\nmetadata:\n  name: secret-access-binding\n  namespace: vault\n  labels:\n    app: secure-app\nroleRef:\n  apiGroup: rbac.authorization.k8s.io\n  kind: Role\n  name: secret-access\nsubjects:\n- kind: ServiceAccount\n  name: secure-sa\n  namespace: vault\nEOF\n\nUpdate the Deployment\nPatch the deployment to include all security requirements:\n\n\nkubectl patch deployment secure-app -n vault --type='strategic' --patch='\n spec:\n   template:\n     spec:\n       serviceAccountName: secure-sa\n       securityContext:\n         runAsNonRoot: true\n         runAsUser: 1001\n         fsGroup: 1001\n       containers:\n       - name: app\n         securityContext:\n           runAsNonRoot: true\n           runAsUser: 1001\n           allowPrivilegeEscalation: false\n           capabilities:\n             drop:\n               - ALL\n         volumeMounts:\n         - name: tls-secret-volume\n           mountPath: /etc/app/tls\n           readOnly: true\n       volumes:\n       - name: tls-secret-volume\n         secret:\n           secretName: app-tls\n           defaultMode: 0400\n '\n\nVerification Commands\nVerify the secret was created correctly:\n\n\nkubectl get secret app-tls -n vault\n\n\n # Verify certificate matches\n kubectl get secret app-tls -n vault -o jsonpath='{.data.tls\\.crt}' | base64 -d | diff - /root/app-cert.crt\n\n\n # Verify key matches  \n kubectl get secret app-tls -n vault -o jsonpath='{.data.tls\\.key}' | base64 -d | diff - /root/app-key.key\nVerify the deployment configuration:\n\n\n# Check ServiceAccount\n kubectl get deployment secure-app -n vault -o jsonpath='{.spec.template.spec.serviceAccountName}'\n\n\n # Check volume mount\n kubectl get deployment secure-app -n vault -o jsonpath='{.spec.template.spec.volumes[?(@.secret.secretName==\"app-tls\")].name}'\n\n\n # Check security context\n kubectl get deployment secure-app -n vault -o jsonpath='{.spec.template.spec.containers[0].securityContext.runAsUser}'\nVerify RBAC permissions:\n\n\n# Test if ServiceAccount can access secrets in vault namespace\n kubectl auth can-i get secrets --as=system:serviceaccount:vault:secure-sa -n vault\n\n\n # Test if ServiceAccount is restricted from other namespaces\n kubectl auth can-i get secrets --as=system:serviceaccount:vault:secure-sa -n default\nCheck pod status:\n\n\nkubectl get pods -n vault -l app=secure-app\n\n\n # Check pod logs for any errors\n kubectl logs -n vault -l app=secure-app --tail=10\n\nTroubleshooting\nIf pods are failing to start:\n\n\n# Check pod events\n kubectl describe pods -n vault -l app=secure-app\n\n\n # Check if secrets are accessible\n kubectl exec -n vault -it $(kubectl get pods -n vault -l app=secure-app -o jsonpath='{.items[0].metadata.name}') -- ls -la /etc/app/tls\n\n\n # Check ServiceAccount exists\n kubectl get serviceaccount secure-sa -n vault\nIf RBAC permissions are incorrect:\n\n\n# Check Role and RoleBinding\n kubectl get role,rolebinding -n vault -l app=secure-app\n\n\n # Describe Role to see permissions\n kubectl describe role secret-access -n vault\n\n\n # Check what the ServiceAccount can do\n kubectl auth can-i --list --as=system:serviceaccount:vault:secure-sa -n vault",
        checks:
          'Is the TLS secret created with correct certificate and key?\nIs the secret mounted as volume with correct name?\nIs the volume mounted at correct path?\nIs the deployment using the correct ServiceAccount?\nAre both Role and RoleBinding created?\nCan the ServiceAccount get and list (but not create) secrets in vault namespace?\nIs the ServiceAccount restricted to vault namespace only?\nIs the container running as non-root user?\nIs allowPrivilegeEscalation set to false for all containers?\nAre the secret files mounted with permissions 0400?',
        guide: {
          title: 'TLS Secret',
          url: 'https://kubernetes.io/docs/concepts/configuration/secret/#tls-secrets',
          keywords:
            'TLS Secrets; kubectl create secret tls; secret volume defaultMode',
          cli: 'kubectl create secret tls --help\nkubectl explain pod.spec.volumes.secret\nopenssl x509 -help',
          tip: 'tls.crt/tls.key tự tạo. Mount không tự bật HTTPS. defaultMode: 0400 (YAML) là 256 decimal; root-owned 0400 có thể không đọc được bởi non-root UID, kiểm tra yêu cầu và quyền thực tế.',
          memorize:
            'kubectl create secret tls NAME --cert=FILE --key=FILE -n NS; secretName; readOnly.',
          status: 'Được phép',
          extra: [],
          topic: 'tls',
          specific:
            'defaultMode 0400 có thể khiến UID 1001 không đọc được file root-owned; kiểm tra đề chỉ chấm cấu hình hay yêu cầu ứng dụng thực sự đọc được.',
        },
      },
      {
        n: 12,
        topics: ['Pod Security Standards', 'Admission controller / Webhook', 'API server hardening'],
        weight: '4/100',
        task: "We want to deploy a PodSecurity admission controller to enforce security standards across the cluster.\ns:\nFix the error in /etc/kubernetes/pki/podsecurity_configuration.yaml which will be used by the PodSecurity admission controller.\nEnsure the restricted level is enforced by default for all namespaces, with baseline used for audit and warn modes, and pin all three modes to the latest policy version. Keep the existing kube-system namespace exemption.\nEnable the plugin on the API server by:\nAdding PodSecurity to the --enable-admission-plugins flag (required when using a custom config file)\nSetting --admission-control-config-file to point to the configuration file\nThe PodSecurity admission controller should reject any pods that don't meet the restricted policy standards.\nNote: After this change, new pods in namespaces without Pod Security labels must meet the restricted standard, so finish tasks that create or roll out pods in other namespaces first.\nA copy of the kube-apiserver.yaml is available in /tmp/kube-apiserver-backup.yaml so you can revert if the configuration goes wrong. Ensure that the kube-apiserver is working correctly, as it will be required for grading the exam.",
        solution:
          'Update /etc/kubernetes/pki/podsecurity_configuration.yaml with the correct PodSecurity configuration:\n\n\napiVersion: apiserver.config.k8s.io/v1\nkind: AdmissionConfiguration\nplugins:\n- name: PodSecurity\n  configuration:\n    apiVersion: pod-security.admission.config.k8s.io/v1\n    kind: PodSecurityConfiguration\n    defaults:\n      enforce: "restricted"\n      enforce-version: "latest"\n      audit: "baseline"\n      audit-version: "latest"\n      warn: "baseline"\n      warn-version: "latest"\n    exemptions:\n      usernames: []\n      runtimeClasses: []\n      namespaces: ["kube-system"]\nUpdate /etc/kubernetes/manifests/kube-apiserver.yaml:\n\n\n   - --enable-admission-plugins=NodeRestriction,PodSecurity\n    - --admission-control-config-file=/etc/kubernetes/pki/podsecurity_configuration.yaml\nThe API server will automatically restart and pickup this configuration.',
        checks:
          'Is the restricted policy enforced by default?\nIs baseline level set for audit and warn modes?\nIs PodSecurity explicitly added to --enable-admission-plugins? (Required when using custom config file)\nIs the PodSecurity config file specified on the API server?\nIs kube-system namespace exempted from PodSecurity?\nDoes the API server reject a pod that does not meet the restricted policy (in a namespace without labels)?',
        guide: {
          title: 'Pod Security Admission',
          url: 'https://kubernetes.io/docs/concepts/security/pod-security-standards/',
          keywords:
            'Pod Security Standards restricted; enforce baseline; Pod Security Admission',
          cli: 'kubectl describe rs -n NAMESPACE\nkubectl get ns --show-labels\nkubectl explain pod.spec.containers.securityContext',
          tip: 'PSA không xóa Pod cũ. Nếu yêu cầu Pod chạy, sửa template theo FailedCreate; nếu yêu cầu từ chối, label rồi xóa Pod, không xóa RS. runAsNonRoot không tự chọn UID; kiểm tra image nếu vẫn lỗi.',
          memorize:
            'restricted: runAsNonRoot, seccomp RuntimeDefault, drop ALL, allowPrivilegeEscalation false; baseline cấm hostPath.',
          status: 'Được phép',
          extra: [
            [
              'Namespace labels',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/',
              'Được phép',
            ],
            [
              'Cluster defaults',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-admission-controller/',
              'Được phép',
            ],
          ],
          topic: 'psa',
          specific:
            'Làm sau các câu tạo Pod khác nếu có thể vì default restricted có thể chặn workload mới. Giữ exemption kube-system và backup.',
        },
      },
      {
        n: 13,
        topics: ['Pod hardening', 'KubeLinter', 'Static Analysis', 'Read-Only Filesystem', 'Image Version Pinning'],
        weight: '4/100',
        task: 'A vulnerable deployment vulnerable-app has been identified in the security-scanning namespace. Your task is to utilize the pre-configured KubeLinter configuration located at /root/kube-linter-config.yaml to identify and rectify all security issues in this deployment.\ns:\nScan the vulnerable deployment using the provided KubeLinter configuration.\nIdentify all security violations present in the deployment.\nAddress and resolve the security issues in the manifest, then apply it so the running deployment vulnerable-app is updated.\nVerify that the revised manifest successfully passes all KubeLinter checks.\nThe manifest of the vulnerable deployment can be found at /tmp/.init/manifests/vulnerable-deployment.yaml, and KubeLinter (kubelinter) is pre-installed with the configuration file already set up.\nNote: Use a specific image tag instead of latest (for example nginx:1.25-alpine). Only the manifest and the deployment settings are checked; the pods do not have to reach the Running state.',
        solution:
          'Step 1: Scan the Vulnerable Deployment\n\n\nkubelinter lint /tmp/.init/manifests/vulnerable-deployment.yaml --config /root/kube-linter-config.yaml \nStep 2: Identify Security Issues\nThe scan will reveal the following security issues:\n\n\n- Privileged container  \n- No read-only root filesystem  \n- Running as root user  \n- Using latest image tag  \n- Missing resource limits \nStep 3: Create a Fixed Deployment\n\n\ncat > /tmp/.init/manifests/vulnerable-deployment.yaml << \'EOF\'\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: vulnerable-app\n  namespace: security-scanning\nspec:\n  replicas: 2\n  selector:\n    matchLabels:\n      app: vulnerable-app\n  template:\n    metadata:\n      labels:\n        app: vulnerable-app\n    spec:\n      securityContext:\n        runAsNonRoot: true\n        runAsUser: 1000\n        fsGroup: 1000\n      affinity:\n        podAntiAffinity:\n          preferredDuringSchedulingIgnoredDuringExecution:\n          - weight: 100\n            podAffinityTerm:\n              labelSelector:\n                matchExpressions:\n                - key: app\n                  operator: In\n                  values:\n                  - vulnerable-app\n              topologyKey: kubernetes.io/hostname\n      containers:\n      - name: app\n        image: nginx:1.25-alpine\n        securityContext:\n          privileged: false\n          readOnlyRootFilesystem: true\n          allowPrivilegeEscalation: false\n          runAsNonRoot: true\n          runAsUser: 1000\n          capabilities:\n            drop:\n            - ALL\n        ports:\n        - containerPort: 80\n        resources:\n          requests:\n            memory: "64Mi"\n            cpu: "50m"\n          limits:\n            memory: "128Mi"\n            cpu: "100m"\nEOF\nStep 4: Apply the Fixed Deployment\n\n\nkubectl apply -f /tmp/.init/manifests/vulnerable-deployment.yaml\nStep 5: Verify Security Fixes\n\n\nkubelinter lint /tmp/.init/manifests/vulnerable-deployment.yaml --config /root/kube-linter-config.yaml',
        checks:
          'Does the fixed deployment pass all KubeLinter checks?\nIs read-only root filesystem enabled?\nIs the container running as non-root?\nIs privileged mode disabled?\nIs a specific image tag used (not latest)?',
        guide: {
          title: 'KubeLinter',
          url: 'https://docs.kubelinter.io/',
          keywords: 'kube-linter lint config; checks',
          cli: 'command -v kube-linter kubelinter\nkube-linter --help\nkube-linter lint --help',
          tip: 'Dùng tên binary thực tế và config đề cho; sửa lỗi theo report rồi apply manifest nếu đề yêu cầu. Không tự đổi image ngoài yêu cầu.',
          memorize: 'lint --config FILE MANIFEST (xác nhận --help).',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [],
          topic: 'linter',
        },
      },
      {
        n: 14,
        topics: ['Kubeadm upgrade'],
        weight: '8/100',
        task: 'The administrator has partially upgraded cluster1.\nComplete the upgrade process by updating the worker node to match the same version as the control plane node.',
        solution:
          "Instructions for Upgrading Kubernetes on Worker Node\nOn the control plane node, execute the following command to check the current node status:\n\n\nkubectl get nodes\nYou should see an output similar to the one below, indicating that the worker node node02 is running an older version of Kubernetes:\n\n\nNAME                    STATUS   ROLES           AGE   VERSION\ncluster1-controlplane   Ready    control-plane   49m   v1.35.0\nnode02                  Ready    worker          29m   v1.34.0\nNext, SSH into node02:\n\n\nssh node02\nOn node02, use your preferred text editor to open the file that defines the Kubernetes APT repository:\n\n\nvim /etc/apt/sources.list.d/kubernetes.list\nOn node02, update the version in the URL to the next available minor release, e.g., v1.35:\n\n\ndeb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/v1.35/deb/ /\nAfter making the changes, save the file and exit the text editor. Proceed with the next instruction.\nOn node02, run the following command to add the release key:\n\n\necho 'y' | curl -fsSL https://pkgs.k8s.io/core:/stable:/v1.35/deb/Release.key | sudo gpg --yes --dearmor -o /etc/apt/keyrings/kubernetes-apt-keyring.gpg\nThen, update the package list:\n\n\nsudo apt-get update\nCheck the available versions of kubeadm:\n\n\napt-cache madison kubeadm\nSwitch back to the control plane node to drain node02:\n\n\nkubectl drain node02 --ignore-daemonsets --delete-emptydir-data\nBased on the version information displayed by apt-cache madison, the available package version for Kubernetes v1.35.0 should be noted. To install kubeadm for Kubernetes v1.35.0, execute the following command on node02:\n\n\nsudo apt-get install -y --allow-change-held-packages kubeadm=1.35.0-1.1\nNow, run the following command to upgrade the node:\n\n\nsudo kubeadm upgrade node\nIf kubeadm is on hold during the upgrade, unhold it or follow the appropriate suggestions mentioned in the output.\nPlease note that the above steps may take several minutes to complete.\nOn node02, unhold and then upgrade the kubelet and kubectl versions:\n\n\nsudo apt-mark unhold kubelet kubectl\nsudo apt-get install --allow-change-held-packages -y kubelet=1.35.0-1.1 kubectl=1.35.0-1.1\nOptionally, hold the versions again:\n\n\nsudo apt-mark hold kubelet kubectl\nOn node02, refresh the systemd configuration and restart the Kubelet service with the following commands:\n\n\nsudo systemctl daemon-reload\nsudo systemctl restart kubelet\nSwitch back to the control plane node and uncordon node02:\n\n\nkubectl uncordon node02\nFinally, verify the version upgrade on the control plane node:\n\n\nkubectl get nodes\nYou should now see both nodes at v1.35:\n\n\nNAME                    STATUS   ROLES           AGE   VERSION\ncluster1-controlplane   Ready    control-plane   70m   v1.35.0\nnode02                  Ready    worker          50m   v1.35.0",
        checks:
          'Has the worker node been upgraded to the control plane version?\nIs the worker node in a ready state?',
        guide: {
          title: 'Kubeadm upgrade',
          url: 'https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/upgrading-linux-nodes/',
          keywords:
            'Upgrading Linux nodes; kubeadm upgrade node; drain uncordon',
          cli: 'kubeadm upgrade node --help\napt-cache madison kubeadm\napt-mark showhold\nkubectl drain --help',
          tip: 'Dùng phiên bản controlplane thực tế, không copy số phiên bản ví dụ. Đổi apt repo minor nếu cần; drain rồi nâng kubeadm/kubelet/kubectl; uncordon và kiểm tra Ready.',
          memorize:
            'kubeadm upgrade node; apt-mark unhold/hold; systemctl daemon-reload/restart kubelet.',
          status: 'Được phép',
          extra: [],
          topic: 'upgrade',
        },
      },
      {
        n: 15,
        topics: ['Kubeconfig TLS'],
        weight: '6/100',
        task: 'The kubectl commands executed on cluster2-controlplane are encountering TLS certificate errors.\nIdentify the issue within the kubeconfig file and take the necessary steps to resolve it.\nIf you are unable to execute the kubectl commands successfully, please refer to the kubeconfig backup file located at /root/cert-test/config.backup.',
        solution: '',
        checks: '',
        guide: {
          title: 'Kubeconfig TLS',
          url: 'https://kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/',
          keywords:
            'kubeconfig certificate-authority-data; client-certificate-data; kubectl config',
          cli: 'kubectl config view --help\nkubectl config current-context\nopenssl x509 --help\nkubectl --kubeconfig=FILE get nodes',
          tip: 'Kiểm tra context, server, CA và client cert theo backup. Không dùng insecure-skip-tls-verify để che lỗi nếu mục tiêu sửa TLS. Không in private key.',
          memorize:
            'certificate-authority[-data]; client-certificate[-data]; client-key[-data]; --kubeconfig.',
          status: 'Được phép',
          extra: [],
          topic: 'cert',
          specific:
            'Nguồn không có Solution cho câu này. Hướng dẫn bổ sung: ssh cluster2-controlplane; kiểm tra kubectl config current-context và kubectl config view --minify; xác định file kubeconfig đang dùng (KUBECONFIG hoặc ~/.kube/config). So sánh các trường server, certificate-authority(-data), client-certificate(-data), client-key(-data) với /root/cert-test/config.backup. Thử kubectl --kubeconfig=/root/cert-test/config.backup get nodes; nếu backup hoạt động, sao lưu file lỗi rồi khôi phục đúng file/giá trị bị lỗi. Kiểm tra kubectl get nodes không có TLS error. Không dùng insecure-skip-tls-verify. Không thể xác định trường lỗi cụ thể nếu chưa xem lab.',
        },
      },
      {
        n: 16,
        topics: ['CIS / kube-bench', 'etcd'],
        weight: '4/100',
        task: 'Please exit from cluster2-controlplane and ensure that you are in cluster1-controlplane for the subsequent question.\nRun a CIS Benchmark scan using kube-bench and fix the etcd data directory permission and ownership issues.\ns:\nRun kube-bench to scan the master components\nIdentify the etcd data directory permission violations\nRequirements:\nUse kube-bench with appropriate targets to find the issue\nRestrict the etcd data directory permissions and set its ownership to the CIS recommended values (checks 1.1.11 and 1.1.12; the etcd user and group already exist)\nVerify that the fix resolves the violations\nkube-bench is pre-installed. Focus on finding and fixing the etcd data directory permission issue specifically.',
        solution:
          'CIS Benchmark etcd Permission Fix\nStep 1: Run CIS Benchmark Scan\n\n\nkube-bench run --targets master\nStep 2: Identify the etcd Permission Issue\nLook for output like this in the scan results:\n\n\n[FAIL] 1.1.11 Ensure that the etcd data directory permissions are set to 700 or more restrictive (Automated)\n[FAIL] 1.1.12 Ensure that the etcd data directory ownership is set to etcd:etcd (Automated)\nStep 3: Fix the etcd Directory Permissions\n\n\n# Set restrictive permissions on etcd directory\nchmod 700 /var/lib/etcd\n\n\n# Set proper ownership (if etcd user exists)\nchown etcd:etcd /var/lib/etcd\nif the user is not available you can create it :\n\n\nsudo groupadd etcd 2>/dev/null || true\nsudo useradd -r -g etcd -s /bin/false etcd 2>/dev/null || true\nStep 4: Verify the Fix\n\n\n# Check current permissions\nls -ld /var/lib/etcd\n# Should show: drwx------\n\n\n# Run kube-bench again to verify the fix\nkube-bench run --targets master | grep "1.1.12"\n# Should now show: [PASS]',
        checks:
          'Is the etcd data directory owned by etcd:etcd?\nAre etcd data directory permissions 700 or more restrictive?\nDo the etcd data directory checks 1.1.11 and 1.1.12 pass in kube-bench?',
        guide: {
          title: 'CIS / kube-bench',
          url: 'https://github.com/aquasecurity/kube-bench',
          keywords:
            'kube-bench targets master node; benchmark; remediation',
          cli: 'kube-bench --help\nkube-bench run --help\nsystemctl cat kubelet\nstat -c "%a %U:%G %n" /var/lib/etcd\n grep -- --data-dir /etc/kubernetes/manifests/etcd.yaml',
          tip: 'Đọc remediation thực tế, chỉ sửa FAIL theo đề. Xác định đúng service file và data-dir. Không chmod/chown bừa tất cả thư mục có chữ etcd, nhất là PKI. Nếu yêu cầu recursive: thư mục 700, file 600, đúng data-dir; kiểm tra etcd healthy.',
          memorize:
            'chmod 600 kubelet files; etcd:etcd; data-dir 700; --profiling=false.',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [
            ['etcd docs', 'https://etcd.io/docs/', 'Được phép'],
            [
              'Kubelet flags',
              'https://kubernetes.io/docs/reference/command-line-tools-reference/kubelet/',
              'Được phép',
            ],
          ],
          topic: 'cis',
        },
      },
    ],
  },
  {
    name: 'Mock 3',
    domainQuestions: {
      'cluster-setup': [8, 11],
      'cluster-hardening': [10],
      'system-hardening': [1, 13, 15],
      'microservice-vulnerabilities': [2, 3, 5, 6, 7, 14, 16],
      'supply-chain': [12],
      'runtime-security': [4, 9],
    },
    questions: [
      {
        n: 1,
        topics: ['AppArmor', 'Pod hardening'],
        weight: '8/100',
        task: 'A deployment named frontend in the apparmor-demo namespace requires additional security isolation. An AppArmor profile has been created at /etc/apparmor.d/containers/restricted-frontend with the following security restrictions:\nPrevents the container from writing to /etc/, /bin/, /sbin/, /usr/bin/, and /usr/sbin/ directories\nAllows network access only on TCP and UDP protocols\nBlocks raw socket access\nAllows write access only to /tmp/ directory\nPrevents capability escalation\nYour tasks:\nLoad the AppArmor profile using apparmor_parser\nConfigure the deployment to use the AppArmor profile using the securityContext field (not annotations)\nConfiguration Details:\nContainer name: web\nAppArmor profile type: Localhost\nLocalhostProfile: restricted-frontend (just the profile name, not localhost/restricted-frontend)\nUse the modern securityContext approach instead of deprecated annotations',
        solution:
          'AppArmor Profile Solution\nStep 1: Load the AppArmor Profile\n\n\napparmor_parser /etc/apparmor.d/containers/restricted-frontend\nStep 2: Verify the Profile is Loaded\n\n\napparmor_status | grep restricted-frontend\nStep 3: Configure Deployment to Use AppArmor Profile (Modern Approach)\n\n\nkubectl patch deployment frontend -n apparmor-demo -p \'\n{\n  "spec": {\n    "template": {\n      "spec": {\n        "containers": [\n          {\n            "name": "web",\n            "securityContext": {\n              "appArmorProfile": {\n                "type": "Localhost",\n                "localhostProfile": "restricted-frontend"\n              }\n            }\n          }\n        ]\n      }\n    }\n  }\n}\n\'\n\n\n# After patching, wait for new pod with AppArmor to be created\nkubectl rollout status deployment/frontend -n apparmor-demo --timeout=30s\nStep 4: Verify Configuration\n\n\nkubectl get deployment frontend -n apparmor-demo -o yaml | grep -A5 appArmorProfile',
        checks:
          'Is the AppArmor profile loaded?\nIs the web server running with the restricted-frontend AppArmor profile (set in securityContext, pod or container level)?',
        guide: {
          title: 'AppArmor',
          url: 'https://kubernetes.io/docs/tutorials/security/apparmor/',
          keywords: 'AppArmor; appArmorProfile; Localhost',
          cli: 'aa-status\napparmor_parser --help\nman apparmor_parser\nkubectl explain pod.spec.securityContext.appArmorProfile',
          tip: 'Tên profile trong file khác tên file. Load trên node chạy Pod, kiểm tra enforce và /proc/1/attr/current. Nếu sửa SA, kiểm tra RBAC rồi recreate; không xóa SA đang được workload khác dùng.',
          memorize:
            'apparmor_parser -r FILE; aa-enforce FILE; type: Localhost; localhostProfile là tên profile.',
          status: 'Được phép',
          extra: [],
          topic: 'aa',
        },
      },
      {
        n: 2,
        topics: ['RuntimeClass', 'Pod hardening'],
        weight: '7/100',
        task: 'Create a RuntimeClass and configure a deployment to use it for workload isolation.\ns:\nCreate a RuntimeClass named secured using the runc handler\nCreate a deployment named isolated-app in the runtime-demo namespace that uses this RuntimeClass\nRuntimeClass Requirements:\nName: secured\nHandler: runc\nDeployment Requirements:\nDeployment name: isolated-app\nNamespace: runtime-demo\nReplicas: 1\nContainer name: app\nImage: nginx:alpine\nContainer port: 80\nRuntimeClass: secured\nCreate both resources with the exact specifications above.',
        solution:
          'RuntimeClass Solution\nStep 1: Create RuntimeClass\n\n\ncat << EOF | kubectl apply -f -\napiVersion: node.k8s.io/v1\nkind: RuntimeClass\nmetadata:\n  name: secured\nhandler: runc\nEOF\nStep 2: Create Deployment with RuntimeClass\n\n\ncat << EOF | kubectl apply -f -\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: isolated-app\n  namespace: runtime-demo\nspec:\n  replicas: 1\n  selector:\n    matchLabels:\n      app: isolated-app\n  template:\n    metadata:\n      labels:\n        app: isolated-app\n    spec:\n      runtimeClassName: secured\n      containers:\n      - name: app\n        image: nginx:alpine\n        ports:\n        - containerPort: 80\nEOF\nStep 3: Verify RuntimeClass\n\n\nkubectl get runtimeclass secured\nStep 4: Verify Deployment\n\n\nkubectl get deployment isolated-app -n runtime-demo\nStep 5: Check Pod Status\n\n\nkubectl get pods -n runtime-demo -l app=isolated-app\nStep 6: Test Application\n\n\nkubectl exec -n runtime-demo deployment/isolated-app -- nginx -t',
        checks:
          'Is the secured RuntimeClass created with runc handler?\nIs the deployment using secured RuntimeClass?\nIs the deployment pod running successfully?',
        guide: {
          title: 'RuntimeClass',
          url: 'https://kubernetes.io/docs/concepts/containers/runtime-class/',
          keywords: 'RuntimeClass handler; runtimeClassName',
          cli: 'kubectl explain runtimeclass\nkubectl explain pod.spec.runtimeClassName\nkubectl get runtimeclass\ncrictl info',
          tip: 'handler phải được container runtime cấu hình sẵn; RuntimeClass cluster-scoped. Sửa template rồi rollout.',
          memorize: 'node.k8s.io/v1; handler; runtimeClassName.',
          status: 'Được phép',
          extra: [],
          topic: 'runtime',
        },
      },
      {
        n: 3,
        topics: ['Admission controller / Webhook', 'OPA Gatekeeper', 'Resource Limits'],
        weight: '9/100',
        task: 'OPA Gatekeeper is installed to enforce that all pods in the gatekeeper-demo namespace have resource limits defined. A ConstraintTemplate named k8srequiredresources is already created that validates CPU and memory limits. Create a Constraint that enforces this policy.\ns:\nEnsure Gatekeeper pods are ready in the gatekeeper-system namespace\nVerify the existing ConstraintTemplate k8srequiredresources is ready\nCreate a Constraint named must-have-resources that targets the gatekeeper-demo namespace\nTest the policy by attempting to create a pod without resource limits\nConstraint Requirements:\nName: must-have-resources\nKind: K8sRequiredResources\nTarget namespace: gatekeeper-demo\nParameters: limits: true\nNote: The constraint must apply only to the gatekeeper-demo namespace; other tasks create pods without resource limits. Gatekeeper can take a minute to become ready after the task opens.',
        solution:
          'OPA Gatekeeper Solution\nStep 1: Wait for Gatekeeper to be Ready\n\n\nkubectl get pods -n gatekeeper-system\nStep 2: Verify ConstraintTemplate is Ready\n\n\n# Check that the ConstraintTemplate exists and is ready\nkubectl get constrainttemplate k8srequiredresources\nStep 3: Create Constraint\n\n\ncat << EOF | kubectl apply -f -\napiVersion: constraints.gatekeeper.sh/v1beta1\nkind: K8sRequiredResources\nmetadata:\n  name: must-have-resources\nspec:\n  match:\n    namespaces: ["gatekeeper-demo"]\n  parameters:\n    limits: true\nEOF\nStep 4: Test the Policy\n\n\n# This should fail - no resource limits\ncat << EOF | kubectl apply -f -\napiVersion: v1\nkind: Pod\nmetadata:\n  name: test-pod\n  namespace: gatekeeper-demo\nspec:\n  containers:\n  - name: nginx\n    image: nginx:alpine\nEOF\n\n\n# This should succeed - with resource limits\ncat << EOF | kubectl apply -f -\napiVersion: v1\nkind: Pod\nmetadata:\n  name: test-pod-with-limits\n  namespace: gatekeeper-demo\nspec:\n  containers:\n  - name: nginx\n    image: nginx:alpine\n    resources:\n      limits:\n        cpu: "100m"\n        memory: "128Mi"\nEOF\nStep 5: Verify Constraint Status\n\n\nkubectl get k8srequiredresources must-have-resources -o yaml',
        checks:
          'Is the Constraint created?\nIs the Gatekeeper policy rejecting pods without limits in gatekeeper-demo?\nDoes the constraint apply only to gatekeeper-demo (pods without limits still allowed in other namespaces)?',
        guide: {
          title: 'OPA Gatekeeper',
          url: 'https://open-policy-agent.github.io/gatekeeper/website/docs/howto/',
          keywords:
            'ConstraintTemplate; Constraint; match namespaces; enforcementAction',
          cli: 'kubectl get constrainttemplates\nkubectl api-resources | grep constraints\nkubectl explain KIND.spec --recursive\nkubectl get constrainttemplate -o yaml',
          tip: 'Template có sẵn: tìm kind và schema; tạo Constraint đúng API/kind, namespace match. Không cần học thuộc Rego nếu đề chỉ tạo Constraint.',
          memorize:
            'constraints.gatekeeper.sh/v1beta1 thường dùng; enforcementAction: deny; match.namespaces.',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [],
          topic: 'opa',
        },
      },
      {
        n: 4,
        topics: ['Falco', 'Runtime Investigation', 'Incident Response'],
        weight: '6/100',
        task: 'A Pod is behaving improperly and poses a security threat to the system.\nA Pod belonging to the application analytics is abnormal. It is reading sensitive credential data by accessing the file /etc/shadow.\nFirst, identify the misbehaving Pod that is accessing /etc/shadow.\nNext, scale the Deployment of the misbehaving Pod down to zero replicas.\nNotes\nDo not modify anything else in that Deployment besides scaling replicas.\nDo not modify any other Deployments.\nDo not delete any Deployments.',
        solution:
          'Detecting Sensitive File Access via Falco\nStep 1: Write a custom Falco rule\n\n\nvi /etc/falco/falco_rules.local.yaml\nYou can look at /etc/falco/falco_rules.yaml for template examples of rule structure.\nAdd the following content:\n\n\n# Your custom rules!\n- list: shadow-file\n  items: [/etc/shadow]\n\n\n- rule: shadow-read\n  desc: shadow-read\n  condition: >\n    fd.name in (shadow-file)\n  output: >\n    Sensitive file accessed (container_id=%container.id)\n  priority: NOTICE\n  tags: [file]\nStep 2: Run Falco for 30 seconds to capture events\n\n\nfalco -M 30 -r /etc/falco/falco_rules.local.yaml > shadow.log\nStep 3: Check the output for container IDs\n\n\ncat shadow.log\nSample output:\n\n\n11:15:20.180930443: Notice Sensitive file accessed (container_id=a1b2c3d4e5f6)\n11:15:30.184015793: Notice Sensitive file accessed (container_id=a1b2c3d4e5f6)\nStep 4: Find the Pod from the container ID\nDuring the exam, first use crictl ps to check. If it returns an error, then use docker ps.\nIn the output, the last column shows the Pod name.\n\n\ncrictl ps | grep a1b2c3d4e5f6\nSample output:\n\n\na1b2c3d4e5f6a   ...   Running   busybox   7   ...   collector-74cf4d685c-xk9mq\nStep 5: Identify the Deployment\n\n\nkubectl get pod,deploy -n privilege-monitor | grep collector\nSample output:\n\n\npod/collector-74cf4d685c-xk9mq          1/1     Running   ...\ndeployment.apps/collector          1/1     1            1           ...\nStep 6: Scale the Deployment to zero\n\n\nkubectl scale deployment collector -n privilege-monitor --replicas 0\nStep 7: Verify\n\n\nkubectl get deployments -n privilege-monitor\nExpected output:\n\n\nNAME         READY   UP-TO-DATE   AVAILABLE   AGE\naggregator   1/1     1            1           ...\ncollector    0/0     0            0           ...\nreporter     1/1     1            1           ...',
        checks:
          'Is the targeted deployment scaled to zero replicas?\nIs the expected deployment still running?\nIs the other expected deployment still running?',
        guide: {
          title: 'Runtime incident',
          url: 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/',
          keywords: 'Debug Running Pods; kubectl logs; crictl',
          cli: 'kubectl logs --help\nkubectl describe pod NAME -n NS\ncrictl --help',
          tip: 'Đọc đề để xác định hành động cần làm; lưu evidence trước khi xóa nếu yêu cầu. Không xóa workload khác.',
          memorize:
            'kubectl get/describe/logs; xác định namespace và owner.',
          status: 'Được phép',
          extra: [],
          topic: 'incident',
        },
      },
      {
        n: 5,
        topics: ['Pod hardening'],
        weight: '6/100',
        task: 'Create a pod named secure-pod in the security-context-demo namespace. This pod requires enhanced security configurations.\nPod Requirements:\nPod name: secure-pod\nNamespace: security-context-demo\nLabel: app: secure-pod\nImage: nginxinc/nginx-unprivileged:alpine\nContainer port: 8080\nSecurity Context Requirements:\nPod-level: Set runAsNonRoot: true, runAsUser: 1001, runAsGroup: 1001\nContainer-level: Set allowPrivilegeEscalation: false\nContainer-level: Drop all Linux capabilities (capabilities.drop: ["ALL"])\nEnsure these security settings are applied correctly while maintaining pod functionality.',
        solution:
          'Pod Security Context Solution\nStep 1: Create the secure pod\n\n\ncat << EOF | kubectl apply -f -\napiVersion: v1\nkind: Pod\nmetadata:\n  name: secure-pod\n  namespace: security-context-demo\n  labels:\n    app: secure-pod\nspec:\n  securityContext:\n    runAsNonRoot: true\n    runAsUser: 1001\n    runAsGroup: 1001\n  containers:\n  - name: nginx\n    image: nginxinc/nginx-unprivileged:alpine\n    ports:\n    - containerPort: 8080\n    securityContext:\n      allowPrivilegeEscalation: false\n      capabilities:\n        drop:\n        - ALL\nEOF\nStep 2: Verify the pod is running\n\n\nkubectl get pod secure-pod -n security-context-demo\nStep 3: Check security context details\n\n\nkubectl describe pod secure-pod -n security-context-demo\nStep 4: Test the pod functionality\n\n\nkubectl exec -n security-context-demo secure-pod -- nginx -t',
        checks:
          'Is the pod configured to run as non-root?\nIs the pod running as user ID 1001?\nIs privilege escalation disabled?\nIs the pod running successfully?\nIs runAsGroup 1001 set and are all capabilities dropped?',
        guide: {
          title: 'SecurityContext',
          url: 'https://kubernetes.io/docs/tasks/configure-pod-container/security-context/',
          keywords:
            'Configure a Security Context; readOnlyRootFilesystem; capabilities; runAsUser',
          cli: 'kubectl explain pod.spec.securityContext\nkubectl explain pod.spec.containers.securityContext\nkubectl rollout status deploy/NAME -n NS',
          tip: 'runAsUser có thể đặt Pod/container; container override Pod. readOnlyRootFilesystem và allowPrivilegeEscalation chỉ ở container. Giữ writable mounts cần thiết, kiểm tra mọi container/init container.',
          memorize:
            'runAsUser, runAsGroup, runAsNonRoot, capabilities.drop: [ALL], allowPrivilegeEscalation: false, readOnlyRootFilesystem: true.',
          status: 'Được phép',
          extra: [],
          topic: 'sc',
        },
      },
      {
        n: 6,
        topics: ['Pod Security Standards'],
        weight: '7/100',
        task: 'Configure Pod Security Standards for the scc-demo namespace so that non-compliant pods are rejected.\nApply Pod Security Standards labels to the namespace with:\nEnforce level: restricted\nEnforce version: latest\nAudit: restricted\nWarn: restricted\nOnce applied, the restricted profile automatically enforces most of the key controls for you, including:\nno privilege escalation\nrunAsNonRoot\nno host namespaces\na seccomp profile\nall capabilities dropped',
        solution:
          'Security Context Constraints with PSS Solution\nStep 1: Apply Pod Security Standards\n\n\nkubectl label namespace scc-demo \\\n  pod-security.kubernetes.io/enforce=restricted \\\n  pod-security.kubernetes.io/enforce-version=latest \\\n  pod-security.kubernetes.io/audit=restricted \\\n  pod-security.kubernetes.io/warn=restricted \\\n  --overwrite\nStep 2: Test the Restrictions\n\n\n# This should fail - violates multiple PSS rules\nkubectl run test-violation -n scc-demo --image=busybox --restart=Never --command -- sleep 3600\n\n\n# This should work - compliant pod\ncat << EOF | kubectl apply -f -\napiVersion: v1\nkind: Pod\nmetadata:\n  name: test-compliant\n  namespace: scc-demo\nspec:\n  securityContext:\n    runAsNonRoot: true\n    runAsUser: 1000\n    runAsGroup: 1000\n    seccompProfile:\n      type: RuntimeDefault\n  containers:\n  - name: test\n    image: nginxinc/nginx-unprivileged:alpine\n    securityContext:\n      allowPrivilegeEscalation: false\n      capabilities:\n        drop:\n        - ALL\n    ports:\n    - containerPort: 8080\nEOF\nStep 3: Verify PSS Enforcement\n\n\n# Check namespace labels\nkubectl get namespace scc-demo --show-labels\n\n\n# Test that privileged pods are blocked\nkubectl run test-privileged -n scc-demo --image=busybox --restart=Never --privileged --command -- sleep 3600',
        checks:
          'Is the restricted policy enforced?\nIs the latest version configured?\nIs PSS rejecting non-compliant pods?\nAre audit and warn set to restricted?',
        guide: {
          title: 'Pod Security Admission',
          url: 'https://kubernetes.io/docs/concepts/security/pod-security-standards/',
          keywords:
            'Pod Security Standards restricted; enforce baseline; Pod Security Admission',
          cli: 'kubectl describe rs -n NAMESPACE\nkubectl get ns --show-labels\nkubectl explain pod.spec.containers.securityContext',
          tip: 'PSA không xóa Pod cũ. Nếu yêu cầu Pod chạy, sửa template theo FailedCreate; nếu yêu cầu từ chối, label rồi xóa Pod, không xóa RS. runAsNonRoot không tự chọn UID; kiểm tra image nếu vẫn lỗi.',
          memorize:
            'restricted: runAsNonRoot, seccomp RuntimeDefault, drop ALL, allowPrivilegeEscalation false; baseline cấm hostPath.',
          status: 'Được phép',
          extra: [
            [
              'Namespace labels',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/',
              'Được phép',
            ],
            [
              'Cluster defaults',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-admission-controller/',
              'Được phép',
            ],
          ],
          topic: 'psa',
        },
      },
      {
        n: 7,
        topics: ['Pod Security Standards', 'Pod hardening', 'Seccomp'],
        weight: '6/100',
        task: 'Migrate the existing deployment legacy-app in the pss-migration namespace to comply with the Pod Security Standards restricted policy level.\nCurrent Issues:\nThe deployment has insecure settings that violate the restricted policy:\nprivileged: true (must be false)\nrunAsUser: 0 (must be non-root)\nRequired Changes:\nSet privileged: false\nSet runAsNonRoot: true at container level\nSet allowPrivilegeEscalation: false\nDrop all capabilities (capabilities.drop: ["ALL"])\nUse runAsUser: 101 (nginx user)\nEnsure the deployment maintains functionality on port 8080 after migration.\nThe deployment uses the nginx-unprivileged image which runs as UID 101 by default.',
        solution:
          'PSS Migration Solution\nStep 1: Enable Pod Security Standards\n\n\nkubectl label namespace pss-migration \\\n  pod-security.kubernetes.io/enforce=restricted \\\n  pod-security.kubernetes.io/enforce-version=latest \\\n  --overwrite\nStep 2: Update Deployment to be PSS Compliant\n\n\nkubectl patch deployment legacy-app -n pss-migration -p \'\n{\n  "spec": {\n    "template": {\n      "spec": {\n        "securityContext": {\n          "seccompProfile": {\n            "type": "RuntimeDefault"\n          }\n        },\n        "containers": [\n          {\n            "name": "app",\n            "image": "nginxinc/nginx-unprivileged:alpine",\n            "securityContext": {\n              "privileged": false,\n              "runAsNonRoot": true,\n              "runAsUser": 101,\n              "allowPrivilegeEscalation": false,\n              "capabilities": {\n                "drop": ["ALL"]\n              }\n            },\n            "ports": [\n              {\n                "containerPort": 8080\n              }\n            ]\n          }\n        ]\n      }\n    }\n  }\n}\n\'\nStep 3: Verify Migration\n\n\nkubectl get deployment legacy-app -n pss-migration\nkubectl get pods -n pss-migration -l app=legacy-app\nkubectl exec -n pss-migration deployment/legacy-app -- nginx -t',
        checks:
          'Is privileged mode disabled?\nIs runAsNonRoot enabled?\nIs allowPrivilegeEscalation disabled?\nAre all capabilities dropped?\nDoes the deployment run as UID 101 with all replicas ready?',
        guide: {
          title: 'Pod Security Admission',
          url: 'https://kubernetes.io/docs/concepts/security/pod-security-standards/',
          keywords:
            'Pod Security Standards restricted; enforce baseline; Pod Security Admission',
          cli: 'kubectl describe rs -n NAMESPACE\nkubectl get ns --show-labels\nkubectl explain pod.spec.containers.securityContext',
          tip: 'PSA không xóa Pod cũ. Nếu yêu cầu Pod chạy, sửa template theo FailedCreate; nếu yêu cầu từ chối, label rồi xóa Pod, không xóa RS. runAsNonRoot không tự chọn UID; kiểm tra image nếu vẫn lỗi.',
          memorize:
            'restricted: runAsNonRoot, seccomp RuntimeDefault, drop ALL, allowPrivilegeEscalation false; baseline cấm hostPath.',
          status: 'Được phép',
          extra: [
            [
              'Namespace labels',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/',
              'Được phép',
            ],
            [
              'Cluster defaults',
              'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-admission-controller/',
              'Được phép',
            ],
          ],
          topic: 'psa',
        },
      },
      {
        n: 8,
        topics: ['NetworkPolicy'],
        weight: '7/100',
        task: 'Create a NetworkPolicy in the egress-control namespace that restricts egress traffic to only allow:\nDNS queries (UDP/TCP port 53) to any destination\nHTTPS traffic (TCP port 443) to public IP ranges (excluding private IPs)\nBlock all other egress traffic\nNetworkPolicy Requirements:\nName: restrict-egress\nNamespace: egress-control\nApply to all pods in the namespace (empty podSelector)\nUse CIDR 0.0.0.0/0 with exceptions for private IP ranges:\n10.0.0.0/8\n172.16.0.0/12\n192.168.0.0/16\nThe policy should apply to all pods in the namespace. Use ipBlock with except to exclude private IPs.',
        solution:
          'Egress Network Policy Solution\nStep 1: Create Egress NetworkPolicy\n\n\ncat << EOF | kubectl apply -f -\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata:\n  name: restrict-egress\n  namespace: egress-control\nspec:\n  podSelector: {}\n  policyTypes:\n  - Egress\n  egress:\n  # Allow DNS\n  - ports:\n    - port: 53\n      protocol: UDP\n    - port: 53\n      protocol: TCP\n\n\n  # Allow HTTPS to public IP ranges (excluding private IPs)\n  - ports:\n    - port: 443\n      protocol: TCP\n    to:\n    - ipBlock:\n        cidr: 0.0.0.0/0\n        except:\n        - 10.0.0.0/8\n        - 172.16.0.0/12\n        - 192.168.0.0/16\nEOF\nStep 2: Test the Policy\n\n\n# Create a test pod\nkubectl run test-pod -n egress-control --image=appropriate/curl --command -- sleep 3600\n\n\n# Wait for pod to be ready\nkubectl wait --for=condition=ready pod/test-pod -n egress-control --timeout=30s\n\n\necho "=== Testing DNS (should work) ==="\nkubectl exec -n egress-control test-pod -- nslookup google.com\n\n\necho "=== Testing HTTPS to allowed domain (should work) ==="\nkubectl exec -n egress-control test-pod -- curl -I --connect-timeout 3 https://google.com\n\n\necho "=== Testing HTTP (should be blocked) ==="\nkubectl exec -n egress-control test-pod -- curl -I --connect-timeout 3 http://example.com\nStep 3: Verify Policy Configuration\n\n\nkubectl get networkpolicy restrict-egress -n egress-control -o yaml',
        checks:
          'Is the egress NetworkPolicy created?\nDoes the policy allow TCP 443 only to 0.0.0.0/0 except the three private ranges?\nIs the policy configured for Egress traffic?\nDoes the policy allow DNS on port 53 over UDP and TCP?',
        guide: {
          title: 'NetworkPolicy',
          url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
          keywords:
            'Network Policies; namespaceSelector podSelector; ipBlock except; default deny',
          cli: 'kubectl explain networkpolicy.spec.ingress.from\nkubectl explain networkpolicy.spec.egress.to\nkubectl explain networkpolicy.spec.egress.ports\nkubectl get pods -A --show-labels',
          tip: 'Một peer có cả hai selector = AND; hai phần tử list = OR. Policy additive; ipBlock except không phải explicit deny và có thể bị policy khác allow. Kiểm tra CNI, DNS TCP/UDP, IPv6 nếu cần.',
          memorize:
            'podSelector đích; policyTypes; ingress/from hoặc egress/to; ports cùng cấp from/to.',
          status: 'Được phép',
          extra: [],
          topic: 'net',
        },
      },
      {
        n: 9,
        topics: ['Audit Policy', 'API server hardening'],
        weight: '9/100',
        task: "Enable audit logging for the Kubernetes API server to monitor security-relevant events. Please adhere to the following steps:\nCreate an audit policy at /etc/kubernetes/audit-policy.yaml that logs at Metadata level for all requests, omitting the RequestReceived stage.\nConfigure audit log rotation with the following specifications: a maximum size of 100MB, retain 10 backups, and maintain logs for a maximum of 30 days.\nSet the audit log path to /var/log/kubernetes/audit.log.\nMount the necessary directories to facilitate the API server's access to policy files and enable log writing.\nPlease ensure that the API server continues to function normally after implementing these changes to be able to resume the exam.\nIn the event that the API server does not recover, a backup is stored at /root/kube-apiserver-backup.yaml. To restore the API server, execute the following commands:\n\n\ncp /root/kube-apiserver-backup.yaml /etc/kubernetes/manifests/kube-apiserver.yaml\nsleep 45\nkubectl get nodes",
        solution:
          "API Server Audit Logging Solution\nStep 1: Prepare\n\n\nmkdir -p /etc/kubernetes\nmkdir -p /var/log/kubernetes\n\n\ncat > /etc/kubernetes/audit-policy.yaml << 'EOF'\napiVersion: audit.k8s.io/v1\nkind: Policy\nrules:\n- level: Metadata\n  omitStages:\n  - RequestReceived\nEOF\nStep 2: Update API Server Manifest\nEdit /etc/kubernetes/manifests/kube-apiserver.yaml:\nAdd to command array (insert among other flags):\n\n\n- --audit-policy-file=/etc/kubernetes/audit-policy.yaml\n- --audit-log-path=/var/log/kubernetes/audit.log\n- --audit-log-maxage=30\n- --audit-log-maxbackup=10\n- --audit-log-maxsize=100\nAdd to volumeMounts section:\n\n\n- mountPath: /etc/kubernetes\n  name: k8s-config\n  readOnly: true\n- mountPath: /var/log/kubernetes\n  name: audit-logs\nAdd to volumes section:\n\n\n- hostPath:\n    path: /etc/kubernetes\n    type: DirectoryOrCreate\n  name: k8s-config\n- hostPath:\n    path: /var/log/kubernetes\n    type: DirectoryOrCreate\n  name: audit-logs\nStep 3: Verify Configuration\n\n\n# Wait for API server to restart (may take 30-60 seconds)\nsleep 45\n\n\n# Verify API server is running\nkubectl get nodes\n\n\n# Check audit log is being created\nls -la /var/log/kubernetes/audit.log\n\n\n# Generate some audit events\nkubectl get pods\nkubectl get nodes\nStep 4: Troubleshooting\nIf API server doesn't recover:\n\n\ncp /root/kube-apiserver-backup.yaml /etc/kubernetes/manifests/kube-apiserver.yaml\nsleep 45\nkubectl get nodes",
        checks:
          'Is the API server responding after configuration changes?\nDoes the running API server use /etc/kubernetes/audit-policy.yaml (Metadata level, RequestReceived omitted)?\nDoes the running API server write the audit log to /var/log/kubernetes/audit.log?\nIs the audit log file being written with Metadata-level events?\nIs API server container in running state?\nIs log rotation set (maxsize 100, maxbackup 10, maxage 30)?',
        guide: {
          title: 'API server Auditing',
          url: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/',
          keywords:
            'Auditing; Audit policy; audit-log-maxbackup; audit-policy-file',
          cli: 'grep -n audit /etc/kubernetes/manifests/kube-apiserver.yaml\ncrictl ps -a --name kube-apiserver\ncrictl logs CONTAINER_ID\nkubectl get --raw=/readyz',
          tip: 'Backup ngoài manifests; viết policy trước; mount policy readOnly và cả /var/log để rotate. Rule đầu tiên match. Policy không hot reload; restart API nếu chỉnh sau. maxbackup=3 là 3 backup + file active.',
          memorize:
            'audit.k8s.io/v1; levels None/Metadata/Request/RequestResponse; group apps; 5 audit flags.',
          status: 'Được phép',
          extra: [
            [
              'API server flags',
              'https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/',
              'Được phép',
            ],
          ],
          topic: 'audit',
        },
      },
      {
        n: 10,
        topics: ['ClusterRoleBinding', 'RBAC', 'ServiceAccount', 'ClusterRole', 'RoleBinding'],
        weight: '7/100',
        task: 'A security team needs cross-namespace monitoring capabilities with restricted permissions. Create RBAC resources that allow a ServiceAccount to read pods across multiple namespaces while following the principle of least privilege.\nRequirements:\nCreate a ServiceAccount named cluster-monitor in the monitoring-ns namespace\nCreate a ClusterRole named pod-reader-clusterrole that allows get, list, and watch operations on pods\nGrant the ServiceAccount access only in the monitoring-ns and apparmor-demo namespaces\nLabel the monitoring-ns and apparmor-demo namespaces with monitoring: enabled\nCreate a RoleBinding named cross-namespace-monitor in each of the allowed namespaces (monitoring-ns and apparmor-demo) that references the ClusterRole\nNote: Use namespace-scoped RoleBindings (not ClusterRoleBinding) to restrict access to only the specified namespaces.\nEnsure the ServiceAccount has the minimum required permissions following the principle of least privilege.',
        solution:
          'Advanced RBAC with Restricted Namespace Access Solution\nStep 1: Create the ServiceAccount\n\n\nkubectl create serviceaccount cluster-monitor -n monitoring-ns\nStep 2: Label the namespaces\n\n\nkubectl label namespace monitoring-ns monitoring=enabled --overwrite\nkubectl label namespace apparmor-demo monitoring=enabled --overwrite\nStep 3: Create the ClusterRole with pod read permissions\n\n\ncat << EOF | kubectl apply -f -\napiVersion: rbac.authorization.k8s.io/v1\nkind: ClusterRole\nmetadata:\n  name: pod-reader-clusterrole\nrules:\n- apiGroups: [""]\n  resources: ["pods"]\n  verbs: ["get", "list", "watch"]\nEOF\nStep 4: Create RoleBindings in allowed namespaces only\n\n\nfor ns in monitoring-ns apparmor-demo; do\ncat << EOF | kubectl apply -f -\napiVersion: rbac.authorization.k8s.io/v1\nkind: RoleBinding\nmetadata:\n  name: cross-namespace-monitor\n  namespace: ${ns}\nroleRef:\n  apiGroup: rbac.authorization.k8s.io\n  kind: ClusterRole\n  name: pod-reader-clusterrole\nsubjects:\n- kind: ServiceAccount\n  name: cluster-monitor\n  namespace: monitoring-ns\nEOF\ndone\nStep 5: Verify permissions\n\n\n# Allowed namespaces\nkubectl auth can-i get pods --as=system:serviceaccount:monitoring-ns:cluster-monitor -n monitoring-ns\nkubectl auth can-i get pods --as=system:serviceaccount:monitoring-ns:cluster-monitor -n apparmor-demo\n\n\n# Disallowed namespace (should return no)\nkubectl auth can-i get pods --as=system:serviceaccount:monitoring-ns:cluster-monitor -n default',
        checks:
          'Is the cluster-monitor ServiceAccount created?\nDoes the ClusterRole allow exactly get, list and watch on pods (any order)?\nIs the RoleBinding correctly configured in monitoring-ns?\nIs the RoleBinding correctly configured in apparmor-demo?\nIs monitoring-ns labeled correctly?\nIs apparmor-demo labeled correctly?\nCan the ServiceAccount get pods in monitoring-ns?\nCan the ServiceAccount get pods in apparmor-demo?\nIs access correctly denied in non-allowed namespaces?',
        guide: {
          title: 'RBAC',
          url: 'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
          keywords:
            'Using RBAC Authorization; RoleBinding; kubectl auth can-i',
          cli: 'kubectl auth can-i --help\nkubectl create role --help\nkubectl create rolebinding --help\nkubectl get rolebinding -A -o wide\nkubectl get clusterrolebinding -o wide',
          tip: 'RBAC additive, không có deny; kiểm tra group bindings. roleRef immutable; rules sửa được. pods không bao gồm pods/exec. Quyền tạo binding không tự cho phép bind cluster-admin nếu thiếu bind hoặc quyền tương ứng.',
          memorize:
            'apiGroups: [""] cho pods/secrets/configmaps; --as=USER; --as=system:serviceaccount:NS:SA.',
          status: 'Được phép',
          extra: [],
          topic: 'rbac',
        },
      },
      {
        n: 11,
        topics: ['NetworkPolicy', 'Dashboard hardening'],
        weight: '5/100',
        task: 'Secure the Kubernetes Dashboard deployment by implementing network segmentation:\nCreate a NetworkPolicy named restrict-dashboard-access in the kubernetes-dashboard namespace with the following specifications:\nApply to all pods with label k8s-app: kubernetes-dashboard\nOnly allow ingress traffic from within the same namespace (kubernetes-dashboard)\nOnly allow TCP traffic on port 8443\nBlock all other ingress traffic\nThis will restrict dashboard access to only pods within the dashboard namespace.\nFocus on network-level security. The dashboard is already deployed and running.',
        solution:
          'Kubernetes Dashboard Network Security Solution\nStep 1: Create NetworkPolicy\n\n\nkubectl apply -f - <<EOF\napiVersion: networking.k8s.io/v1\nkind: NetworkPolicy\nmetadata:\n  name: restrict-dashboard-access\n  namespace: kubernetes-dashboard\nspec:\n  podSelector:\n    matchLabels:\n      k8s-app: kubernetes-dashboard\n  policyTypes:\n  - Ingress\n  ingress:\n  - from:\n    - namespaceSelector:\n        matchLabels:\n          name: kubernetes-dashboard\n    ports:\n    - protocol: TCP\n      port: 8443\nEOF\nStep 2: Verify Configuration\n\n\n# Check network policy\nkubectl get networkpolicy restrict-dashboard-access -n kubernetes-dashboard\n\n\n# Verify policy details\nkubectl get networkpolicy restrict-dashboard-access -n kubernetes-dashboard -o yaml\n\n\n# Ensure dashboard is still running\nkubectl get pods -n kubernetes-dashboard -l k8s-app=kubernetes-dashboard',
        checks:
          'Is the NetworkPolicy created?\nDoes the NetworkPolicy target the dashboard pods?\nIs port 8443 allowed in the policy?\nDoes the policy allow ingress only from the kubernetes-dashboard namespace?',
        guide: {
          title: 'NetworkPolicy',
          url: 'https://kubernetes.io/docs/concepts/services-networking/network-policies/',
          keywords:
            'Network Policies; namespaceSelector podSelector; ipBlock except; default deny',
          cli: 'kubectl explain networkpolicy.spec.ingress.from\nkubectl explain networkpolicy.spec.egress.to\nkubectl explain networkpolicy.spec.egress.ports\nkubectl get pods -A --show-labels',
          tip: 'Một peer có cả hai selector = AND; hai phần tử list = OR. Policy additive; ipBlock except không phải explicit deny và có thể bị policy khác allow. Kiểm tra CNI, DNS TCP/UDP, IPv6 nếu cần.',
          memorize:
            'podSelector đích; policyTypes; ingress/from hoặc egress/to; ports cùng cấp from/to.',
          status: 'Được phép',
          extra: [],
          topic: 'net',
        },
      },
      {
        n: 12,
        topics: ['Private Registry', 'Image Pull Secrets', 'Kubernetes Secrets'],
        weight: '5/100',
        task: 'A private container registry requires authentication for pulling images. Configure the necessary resources to allow pods in the private-registry-ns namespace to pull images from a private registry.\ns:\nCreate a Secret of type docker-registry named my-registry-key in the private-registry-ns namespace\nUse the following credentials:\nUsername: myuser\nPassword: mypassword\nEmail: myuser@example.com\nRegistry server: registry.example.com\nCreate a Pod named private-app with label app: private-app that references the image pull secret\nUse the busybox image with command ["sleep", "3600"] for testing purposes\nThis ensures secure access to private container images.\nThe pod should use the busybox image for testing since we don\'t have actual access to the private registry.',
        solution:
          'Image Pull Secrets Solution\nStep 1: Create the docker-registry Secret\n\n\nkubectl create secret docker-registry my-registry-key \\\n  --docker-server=registry.example.com \\\n  --docker-username=myuser \\\n  --docker-password=mypassword \\\n  --docker-email=myuser@example.com \\\n  -n private-registry-ns\nStep 2: Create a Pod that uses the image pull secret\n\n\ncat << EOF | kubectl apply -f -\napiVersion: v1\nkind: Pod\nmetadata:\n  name: private-app\n  namespace: private-registry-ns\n  labels:\n    app: private-app\nspec:\n  containers:\n  - name: app\n    image: busybox\n    command: ["sleep", "3600"]\n  imagePullSecrets:\n  - name: my-registry-key\nEOF\nStep 3: Verify the configuration\n\n\n# Check the secret was created\nkubectl get secret my-registry-key -n private-registry-ns -o yaml\n\n\n# Check the pod is using the image pull secret\nkubectl get pod private-app -n private-registry-ns -o yaml | grep -A5 imagePullSecrets\n\n\n# Verify the pod is running\nkubectl get pod private-app -n private-registry-ns\n\n\n# Check pod events for any pull issues\nkubectl describe pod private-app -n private-registry-ns\nAlternative: Using YAML manifest for the secret\n\n\n# You can also create the secret using a YAML file:\ncat << EOF | kubectl apply -f -\napiVersion: v1\nkind: Secret\nmetadata:\n  name: my-registry-key\n  namespace: private-registry-ns\ntype: kubernetes.io/dockerconfigjson\ndata:\n  .dockerconfigjson: $(echo \'{"auths":{"registry.example.com":{"username":"myuser","password":"mypassword","email":"myuser@example.com","auth":"\'$(echo -n \'myuser:mypassword\' | base64)\'"}}}\' | base64 -w0)\nEOF',
        checks:
          'Is the docker-registry secret created?\nIs the secret of correct type?\nDoes the pod reference the image pull secret?\nIs the pod running successfully?',
        guide: {
          title: 'Private registry',
          url: 'https://kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/',
          keywords:
            'Pull an Image from a Private Registry; imagePullSecrets',
          cli: 'kubectl create secret docker-registry --help\nkubectl explain pod.spec.imagePullSecrets',
          tip: 'Secret phải cùng namespace; tránh lộ password vào shell history khi có cách an toàn hơn.',
          memorize:
            'imagePullSecrets: [{name: SECRET}]; kubernetes.io/dockerconfigjson.',
          status: 'Được phép',
          extra: [],
          topic: 'registry',
        },
      },
      {
        n: 13,
        topics: ['Seccomp', 'Pod hardening'],
        weight: '4/100',
        task: "A security audit identified that containers in the secure-runtime namespace could be vulnerable to process debugging attacks. There is already a pod named secure-app running in this namespace.\nYour tasks:\nCreate a custom seccomp profile at /var/lib/kubelet/seccomp/profiles/block-debug.json with:\ndefaultAction: SCMP_ACT_ALLOW (allow all syscalls by default)\nBlock specific syscalls: ptrace and process_vm_readv\nUse SCMP_ACT_ERRNO action for the blocked syscalls\nRecreate the secure-app pod to use this custom seccomp profile:\nseccompProfile type: Localhost\nlocalhostProfile: profiles/block-debug.json\nEnsure the pod remains functional and can still serve nginx content\nNote: Since you cannot modify a running pod's security context, you must delete and recreate the pod.",
        solution:
          'Syscall Filtering with Seccomp Solution\nCreate the custom seccomp profile:\n\n\ncat > /var/lib/kubelet/seccomp/profiles/block-debug.json <<\'EOF\'\n{\n    "defaultAction": "SCMP_ACT_ALLOW",\n    "syscalls": [\n        {\n            "names": [\n                "ptrace",\n                "process_vm_readv"\n            ],\n            "action": "SCMP_ACT_ERRNO"\n        }\n    ]\n}\nEOF\nApply the seccomp profile to the existing pod:\nSince it is not possible to modify a running pod\'s security context directly, the pod must be recreated:\n\n\n# Delete the existing pod\nkubectl delete pod secure-app -n secure-runtime\n\n\n# Create a new pod with the seccomp profile\nkubectl apply -f - <<\'EOF\'\napiVersion: v1\nkind: Pod\nmetadata:\n  name: secure-app\n  namespace: secure-runtime\nspec:\n  securityContext:\n    seccompProfile:\n      type: Localhost\n      localhostProfile: profiles/block-debug.json\n  containers:\n  - name: nginx-container\n    image: nginx:alpine\n    ports:\n    - containerPort: 80\nEOF',
        checks:
          'Does the pod use the Localhost profile profiles/block-debug.json (pod or container level)?\nIs the pod running successfully?\nDoes the seccomp profile block debugging syscalls?\nIs the default action set to allow?\nCan the pod still serve nginx normally?',
        guide: {
          title: 'Seccomp',
          url: 'https://kubernetes.io/docs/tutorials/security/seccomp/',
          keywords:
            'Restrict syscalls Seccomp; localhostProfile; SCMP_ACT_ERRNO',
          cli: 'kubectl explain pod.spec.securityContext.seccompProfile\nls /var/lib/kubelet/seccomp/profiles\njq . /root/CKS/audit.json',
          tip: 'mkdir -p profiles trước khi mv. Profile phải tồn tại trên node chạy Pod. SCMP_ACT_LOG chỉ log, không chặn. Với custom profile defaultAction ALLOW + ERRNO theo đúng đề.',
          memorize:
            '/var/lib/kubelet/seccomp; Localhost; profiles/audit.json (relative path).',
          status: 'Được phép',
          extra: [],
          topic: 'seccomp',
        },
      },
      {
        n: 14,
        topics: ['Resource Limits', 'Pod QoS'],
        weight: '5/100',
        task: 'Configure resource limits for a pod to ensure predictable performance and prevent resource starvation. Create a pod named limited-pod in the resource-demo namespace with the following specifications:\nPod Requirements:\nPod name: limited-pod\nNamespace: resource-demo\nLabel: app: limited-pod\nContainer name: app\nImage: nginx:alpine\nResource Configuration:\nCPU request: 100m\nCPU limit: 100m\nMemory request: 64Mi\nMemory limit: 64Mi\ns:\nCreate the pod with both resource requests and limits defined\nEnsure the pod achieves "Guaranteed" QoS class by setting equal requests and limits\nVerify the pod is running successfully',
        solution:
          'Resource Limits and QoS Classes Solution\nStep 1: Create the pod with equal requests and limits for Guaranteed QoS\n\n\ncat << EOF | kubectl apply -f -\napiVersion: v1\nkind: Pod\nmetadata:\n  name: limited-pod\n  namespace: resource-demo\n  labels:\n    app: limited-pod\nspec:\n  containers:\n  - name: app\n    image: nginx:alpine\n    ports:\n    - containerPort: 80\n    resources:\n      requests:\n        cpu: "100m"\n        memory: "64Mi"\n      limits:\n        cpu: "100m"\n        memory: "64Mi"\nEOF\nStep 2: Verify the pod configuration\n\n\n# Check the pod is running\nkubectl get pod limited-pod -n resource-demo\n\n\n# Check resource requests and limits\nkubectl get pod limited-pod -n resource-demo -o jsonpath=\'{.spec.containers[0].resources}\'\n\n\n# Verify QoS class (should be Guaranteed)\nkubectl get pod limited-pod -n resource-demo -o jsonpath=\'{.status.qosClass}\'\nStep 3: Detailed verification\n\n\n# Get detailed pod information\nkubectl describe pod limited-pod -n resource-demo\nUnderstanding QoS Classes:\nGuaranteed: All containers have memory/CPU limits EQUAL to requests\nBurstable: At least one container has memory/CPU request < limit\nBestEffort: No resource requests or limits specified\nKey Points:\nFor Guaranteed QoS, BOTH CPU and memory must have equal requests and limits\nLower memory (64Mi) ensures the pod can schedule on resource-constrained nodes\nGuaranteed pods are last to be killed during resource contention',
        checks:
          'Is CPU request set to 100m (container or pod level)?\nIs memory limit set to 64Mi (container or pod level)?\nDoes the pod have Guaranteed QoS class?\nIs the pod running successfully?',
        guide: {
          title: 'Resource limits',
          url: 'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/',
          keywords:
            'Resource Management for Pods and Containers; requests limits',
          cli: 'kubectl explain pod.spec.containers.resources\nkubectl describe pod NAME',
          tip: 'CPU m = millicores; memory Mi khác M. Giữ requests <= limits; kiểm tra LimitRange và Quota.',
          memorize: 'resources.requests/limits.cpu/memory.',
          status: 'Được phép',
          extra: [],
          topic: 'limits',
        },
      },
      {
        n: 15,
        topics: ['Docker daemon', 'Linux Host Hardening'],
        weight: '3/100',
        task: "Remove a user from the Docker group to enhance security. The user 'develop' should no longer have Docker privileges.\nUse the gpasswd command to remove the user from the docker group",
        solution:
          "Remove User from Docker Group Solution\nStep 1: Remove the user from docker group\n\n\nsudo gpasswd -d develop docker\nStep 2: Verify the user is no longer in docker group\n\n\ngroups develop\nStep 3: Alternative verification methods\n\n\n# Check /etc/group file\ngrep docker /etc/group\n\n\n# Check user's groups\nid develop\nSecurity Benefits:\nPrevents non-privileged users from running Docker commands\nReduces attack surface by limiting who can control containers\nFollows principle of least privilege",
        checks:
          'Is the user successfully removed from the docker group?\nIs the user removed from the docker group in /etc/group?',
        guide: {
          title: 'Linux host hardening',
          url: 'https://man7.org/linux/man-pages/man8/gpasswd.8.html',
          keywords: 'gpasswd delete user group; id; groups',
          cli: 'man gpasswd\nman usermod\nid develop\ngetent group docker',
          tip: 'gpasswd -d develop docker; session đang chạy có thể giữ group cũ, đăng nhập lại để verify.',
          memorize:
            'gpasswd -d USER GROUP; không dùng usermod -G tùy tiện vì có thể xóa group khác.',
          status: 'Chỉ ôn ở nhà / Quick Reference',
          extra: [],
          topic: 'linux',
        },
      },
      {
        n: 16,
        topics: ['Pod hardening', 'hostPath'],
        weight: '6/100',
        task: "Create a pod named volume-app in the volume-security namespace that uses a hostPath volume with proper security measures to restrict volume access and prevent potential host system compromise.\nSecurity Requirements:\nMount the hostPath volume as read-only to prevent modifications to the host filesystem\nUse a specific directory /var/log/app on the host\nSet the volume mount to read-only mode\nEnsure the pod runs as non-root user (UID 1000)\nPod Specifications:\nPod name: volume-app\nNamespace: volume-security\nLabel: app: volume-app\nContainer name: logger\nImage: busybox\nCommand: ['sh', '-c', 'tail -f /dev/null']\nVolume mount path: /app/logs\nThis configuration allows log reading without granting write access to the host system.\nHostPath volumes can be security risks if not properly configured. Always use read-only mounts when possible.",
        solution:
          "HostPath Volume Security Solution\nStep 1: Create the host directory (if not exists)\n\n\nmkdir -p /var/log/app\nStep 2: Create the pod with secured hostPath volume\n\n\ncat << EOF | kubectl apply -f -\napiVersion: v1\nkind: Pod\nmetadata:\n  name: volume-app\n  namespace: volume-security\n  labels:\n    app: volume-app\nspec:\n  securityContext:\n    runAsUser: 1000\n    runAsNonRoot: true\n  volumes:\n  - name: log-volume\n    hostPath:\n      path: /var/log/app\n      type: DirectoryOrCreate\n  containers:\n  - name: logger\n    image: busybox\n    command: ['sh', '-c', 'tail -f /dev/null']\n    volumeMounts:\n    - name: log-volume\n      mountPath: /app/logs\n      readOnly: true\nEOF\nStep 3: Verify the pod configuration\n\n\n# Check the pod is running\nkubectl get pod volume-app -n volume-security\n\n\n# Check volume configuration\nkubectl get pod volume-app -n volume-security -o jsonpath='{.spec.volumes[0]}'\n\n\n# Check volume mount settings\nkubectl get pod volume-app -n volume-security -o jsonpath='{.spec.containers[0].volumeMounts[0]}'\n\n\n# Check security context\nkubectl get pod volume-app -n volume-security -o jsonpath='{.spec.securityContext}'\nStep 4: Test the volume access\n\n\n# Test that we can read from the volume\nkubectl exec -n volume-security volume-app -- ls -la /app/logs/\n\n\n# Test that we cannot write to the volume (should fail)\nkubectl exec -n volume-security volume-app -- touch /app/logs/test.txt\nStep 5: Detailed verification\n\n\n# Get full pod details\nkubectl describe pod volume-app -n volume-security\nSecurity Benefits:\nRead-only mount: Prevents container from modifying host filesystem\nNon-root user: Reduces impact if container is compromised\nSpecific directory: Limits access to only needed host path\nDirectoryOrCreate: Ensures directory exists without excessive permissions",
        checks:
          'Is the hostPath volume pointing to /var/log/app?\nIs the volume mounted as read-only?\nIs the pod running as non-root user (UID 1000, pod or container level)?\nIs the pod running successfully?',
        guide: {
          title: 'Volumes / hostPath',
          url: 'https://kubernetes.io/docs/concepts/storage/volumes/',
          keywords:
            'hostPath Directory; volumeMounts readOnly; securityContext',
          cli: 'kubectl explain pod.spec.volumes.hostPath\nkubectl explain pod.spec.containers.volumeMounts',
          tip: 'hostPath là node-local và bị baseline/restricted chặn. Chỉ mount đường dẫn đề yêu cầu, readOnly nếu cần; kiểm tra ownership và node.',
          memorize:
            'hostPath.path/type; volumeMounts.name/mountPath/readOnly.',
          status: 'Được phép',
          extra: [],
          topic: 'volume',
        },
      },
    ],
  },
  CKS_PREP_2026,
  CKS_EXAMEN_BLANC,
];
