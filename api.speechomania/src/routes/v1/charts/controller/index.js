import * as service from '../service/index.js'

export const list = async (c) => c.json(await service.listCharts(c.get('user')))

export const get = async (c) =>
  c.json(await service.chart(c.get('user'), c.get('valid').params.key, c.req.query()))
