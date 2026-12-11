# Speechomania platform notes

The plan and runbooks for the Speechomania autism learning platform. The codebase has zero comments, so this folder is where decisions, flows and procedures live.

## Built so far (2026-11-05)
- **Foundation:** one repo, github.com/rejoythadathil/speechomania, holding `api.speechomania`, `app.speechomania` and `deploy.speechomania`, with a root Git hook and CI and release workflows.
- **Work views (admin, mentor, parent):** people, children, lessons with versions, remarks, change requests, assessments, dashboards, global search and the audit log, all role-scoped and paginated.
- **Child mode:** 12 games with recorded voice and captions, check-ins (assessments), stars and badges, per-child sensory settings, and generated scenes and sprites.
- **Prod:** live at https://speechomania.deadendengineers.co.in on one DigitalOcean Droplet. Every merge to `main` deploys, and a tagged demo seed is in place for client testing ([06-deployment.md](06-deployment.md)).
- **Not built yet:** off-box backups for the database and media, audio and report workers, media uploads, invite emails. See [10-folder-structure.md](10-folder-structure.md#not-built-yet-next-phases).

Live diagrams of roles, schema, flows and infra: https://claude.ai/artifact/D8tf1JVd6dCtNDvGS3ioGi

## Plan
1. [Product, roles and permissions](01-product.md)
2. [Core flows](02-flows.md)
3. [Views: BoardUI and child mode](03-views.md)
4. [Architecture](04-architecture.md)
5. [Environments: local and prod](05-environments.md)
6. [Deployment: nginx, load balancer, releases](06-deployment.md)
7. [Security and compliance](07-security-compliance.md)
8. [Backup and recovery](08-backup-recovery.md)
9. [Database](09-database.md) (the schema itself is `api.speechomania/prisma/schema.prisma`)
10. [Folder structure](10-folder-structure.md)
11. [Tooling](11-tooling.md)
12. [Backup plan, next piece of work](12-backup-plan.md)

## Audits
- [2026-12-09 code audit](audits/2026-12-09-code-audit.md): every audit so far, line-by-line findings, reuse and duplication
- [2026-12-09 storage and S3 plan](audits/2026-12-09-storage-plan.md): buckets, the library layout, gaps, 13 PRs and their benchmarks
- [2026-12-09 security review](audits/2026-12-09-security.md): what each credential unlocks if stolen, what was checked for leaks, gaps in order
- [2026-12-09 platform roadmap](audits/2026-12-09-platform-roadmap.md): everything the platform needs, 43 PRs in order

[Decision log](decisions.md)

## Runbooks
| When | Runbook |
|---|---|
| Setting up a laptop | [local-setup.md](runbooks/local-setup.md) |
| Building the prod VM the first time | [prod-first-setup.md](runbooks/prod-first-setup.md) |
| Releasing | [deploy.md](runbooks/deploy.md) |
| A release broke something | [rollback.md](runbooks/rollback.md) |
| Data lost, corrupted, or the VM is gone | [restore.md](runbooks/restore.md) |
