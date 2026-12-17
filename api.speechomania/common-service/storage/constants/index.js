export const SIGNATURE_ALGORITHM = 'AWS4-HMAC-SHA256'

export const BUCKET_EXISTS_STATUS = 409

export const SIGNABLE_KEY = /^(?:audio|children|lessons|library)\/(?:[\w-]+\/)*[\w-][\w.-]*$/

export const PUBLIC_PREFIX = 'library/voices/'

export const PUBLIC_KEY = /^library\/voices\//

export const CATALOG_FOLDER = 'catalog/lessons'

export const MEDIA_README = `Speechomania media bucket

library/voices/<voice id>/<model>/<hash>.mp3   one recorded line
library/voices/<voice id>/<model>/<hash>.json  its text, voice, model, settings, timings and when it was recorded
library/voices/unknown/unknown/                lines recorded with a voice or settings no longer configured
catalog/lessons/<slug>.json                    written when a lesson is published: title, version, level and every line with its file
audio/                                         the old flat layout, kept until it is pruned

The file name is a hash of voice, model, settings and text, so a sentence used in many lessons is stored once and a changed sentence is a new file.
Written by the API. Copied nightly to the backup bucket under media/ (deploy.speechomania/backup/scripts/media-backup.sh).
Plan: .notes/audits/2026-12-09-storage-plan.md. Restore: .notes/runbooks/restore.md.
`
