# children

Child profiles. Scoped in the query: admins see every child, mentors their assigned children, parents their own. A child outside your scope is 404.

| Method | Path | Roles | Input | Returns |
|---|---|---|---|---|
| GET | `/children` | all | `status`, `mentor_id`, `parent_id`, `unassigned`, `q`, `page`, `page_size` | page of children |
| POST | `/children` | admin, parent | `display_name`, `date_of_birth`, `timezone` (IANA name, default `Asia/Kolkata`), `sensory_settings` (`motion` normal/reduced, `sound` normal/quiet/off, `colour` normal/low), `consent_given: true`, `parent_id` (admin only) | child |
| GET | `/children/:id` | all | | child plus `lessons` (`id`, `slug`, `title`, `player`, `tag` of its published assigned lessons); the view is audited |
| PATCH | `/children/:id` | admin, parent | `display_name`, `date_of_birth`, `timezone`, `sensory_settings`, `status` (admin only), `pin` (parent only, 4 digits or `null`) | child |
| PUT | `/children/:id/mentor` | admin | `mentor_id` or `null` | child |
| PUT | `/children/:id/lessons` | admin, mentor | `slugs` (published lessons, in order) | child |
| PUT | `/children/:id/photo` | admin, parent | `image_base64` (a JPEG, at most 512 KB; the app crops it to 512×512) | child |
| DELETE | `/children/:id/photo` | admin, parent | | child |
| DELETE | `/children/:id` | admin, parent | | 204; moves the child to Backup (`deleted_at`, `metadata.deleted`), see `backup` |

- Mentors never receive the parent's email or the consent record (`consent_version`, `consent_at`).
- A child added to a family that signed itself up (`metadata.source` is `google_signup`) gets every published lesson, like its first child, because no mentor will choose them. In an invited family the mentor assigns lessons.
- The learning PIN is hashed into `children.pin_hash`; responses only say `has_pin`.
- A child's photo is stored privately in the bucket at `asset/children/<id>/photo-<hash>.jpg` (`children.avatar_key`). Responses carry a short-lived signed `photo_url`, or `null`; the key itself is never sent. Replacing or removing a photo keeps the old file; only erasing a family deletes every photo of its children. Child mode (`/v1/learning/children/:id`) gets the same `photo_url`.
- Consent version comes from `CONSENT_VERSION`.
- `timezone` is where the child lives. It decides which week a play counts in (see `common-service/rollup`) and the dates printed on their reports. Any zone name the runtime knows is accepted (`Asia/Calcutta` as well as `Asia/Kolkata`).

## Errors (`exception/index.js`)
- `childNotFound` 404
- `chooseParent`, `chooseActive(label)` 400: the parent or mentor is missing or not active
- `lessonsNotPublished(slugs)` 400
- `notAPhoto` 400: the upload is not a JPEG
- `photosUnavailable` 503: media storage is not configured

Files: `route/index.js`, `controller/index.js`, `service/index.js`, `validation/index.js`, `constants/index.js`, `exception/index.js`, `tests/index.test.js`.
