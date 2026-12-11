# Deployment Guide (Docker & Kubernetes)

![Docker](https://img.shields.io/badge/Docker-Multi--Stage%20Alpine-0891b2?style=flat-square)
![Kubernetes](https://img.shields.io/badge/Kubernetes-PVC%20%2B%20Probes-4f46e5?style=flat-square)

## Docker Compose

1. Build and start the container:
   ```bash
   docker compose up --build -d
   ```
2. Verify health:
   ```bash
   curl http://127.0.0.1:5050/api/health
   ```
3. SQLite data persists in the named Docker volume `voxora_data` mounted at `/app/data/voxora.db`.

## Kubernetes (`k8s/`)

Manifests included in `k8s/`:
- `k8s/pvc.yaml` — `1Gi` `ReadWriteOnce` volume claim for SQLite persistence.
- `k8s/deployment.yaml` — Runs `voxora:latest` on port `5050` with non-root `securityContext`, `/api/health` readiness & liveness probes, and resource limits.
- `k8s/service.yaml` — `LoadBalancer` service mapping port `80` to `5050`.
- `k8s/ingress.yaml` — `networking.k8s.io/v1` ingress routing `/` to `voxora-service:80`.

Deploy to your cluster:
```bash
docker build -t voxora:latest .
kubectl apply -f k8s/
kubectl get pods,svc
```
