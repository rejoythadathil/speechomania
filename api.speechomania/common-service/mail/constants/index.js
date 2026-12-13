export const FROM_NAME = 'Speechomania'

export const BRAND = {
  blue: '#38b6ff',
  navy: '#12304a',
  text: '#1f2933',
  muted: '#5f6b7a',
  line: '#e4e9f0',
  page: '#f4f7fb'
}

export const TEMPLATES = {
  'otp-code': {
    subject: () => 'Your Speechomania code',
    needs: ['code', 'minutes']
  },
  invite: {
    subject: () => 'You are invited to Speechomania',
    needs: ['name', 'role', 'link']
  },
  welcome: {
    subject: () => 'Welcome to Speechomania',
    needs: ['name', 'link']
  },
  'deletion-requested': {
    subject: () => 'We got your request to delete your account',
    needs: ['name']
  },
  'deletion-declined': {
    subject: () => 'About your request to delete your account',
    needs: ['name', 'reason']
  }
}
