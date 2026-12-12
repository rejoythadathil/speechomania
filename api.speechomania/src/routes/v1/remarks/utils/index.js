import { avatarOf } from '../../../../../common-service/people/utils/index.js'

export function remarkView({ author, ...remark }) {
  return {
    ...remark,
    author_name: author.full_name,
    author_role: author.role,
    author_avatar: avatarOf(author)
  }
}
