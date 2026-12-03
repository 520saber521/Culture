import { createYuejiangTower } from './yuejiang-tower.js'
import { createBeisiPagoda } from './beisi-pagoda.js'
import {
  createBrahmaPalace, createXimatai, createTianningPagoda, createNantongMuseum,
  createHaiqingPagoda, createZhenhuaiTower, createSaltMuseum, createWenchangPavilion,
  createCishouPagoda, createWanghaiTower, createXiangwangGate,
} from './jiangsu-landmarks.js'

export const landmarkModels = {
  nanjing: { build: createYuejiangTower, desktopWidth: 70, mobileWidth: 38 },
  wuxi: { build: createBrahmaPalace, desktopWidth: 60, mobileWidth: 32, labelSide: 'below' },
  xuzhou: { build: createXimatai, desktopWidth: 54, mobileWidth: 31 },
  changzhou: { build: createTianningPagoda, desktopWidth: 42, mobileWidth: 23, labelSide: 'right' },
  suzhou: { build: createBeisiPagoda, desktopWidth: 53, mobileWidth: 28 },
  nantong: { build: createNantongMuseum, desktopWidth: 64, mobileWidth: 34 },
  lianyungang: { build: createHaiqingPagoda, desktopWidth: 43, mobileWidth: 23 },
  huaian: { build: createZhenhuaiTower, desktopWidth: 56, mobileWidth: 31 },
  yancheng: { build: createSaltMuseum, desktopWidth: 65, mobileWidth: 36 },
  yangzhou: { build: createWenchangPavilion, desktopWidth: 42, mobileWidth: 23, offset: [-3, 14] },
  zhenjiang: { build: createCishouPagoda, desktopWidth: 37, mobileWidth: 20, offset: [8, -14] },
  taizhou: { build: createWanghaiTower, desktopWidth: 53, mobileWidth: 28 },
  suqian: { build: createXiangwangGate, desktopWidth: 64, mobileWidth: 35 },
}
