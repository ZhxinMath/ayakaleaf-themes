import { expressify } from '@overleaf/promise-utils'
import AuthenticationController from '../../../../app/src/Features/Authentication/AuthenticationController.mjs'
import SessionManager from '../../../../app/src/Features/Authentication/SessionManager.mjs'
import WorkbenchController from './WorkbenchController.mjs'
import WorkbenchHistoryController from './WorkbenchHistoryController.mjs'
import PermissionsMiddleware, { getAiAccess } from './PermissionsMiddleware.mjs'
import { isConfigured } from './WorkbenchAiClient.mjs'

export default {
  apply(webRouter) {
    webRouter.use('/project', (req, res, next) => {
      res.locals.ExposedSettings.aiAvailable = isConfigured()
      next()
    })
    for (const route of [
      '/Project/:Project_id',
      '/Project/:Project_id/:detachRole(detacher|detached)',
    ]) {
      webRouter.get(
        route,
        expressify(async (req, res, next) => {
          const { chat } = await getAiAccess(
            SessionManager.getLoggedInUserId(req.session)
          )
          if (!chat) res.locals.ExposedSettings.aiAvailable = false
          next()
        })
      )
    }
    webRouter.get(
      '/workbench/access',
      AuthenticationController.requireLogin(),
      WorkbenchController.getAccess
    )
    webRouter.get(
      '/workbench/quota',
      AuthenticationController.requireLogin(),
      WorkbenchController.getQuota
    )
    webRouter.post(
      '/workbench/compact',
      AuthenticationController.requireLogin(),
      PermissionsMiddleware.requireAiAccess,
      WorkbenchController.compactThread
    )
    webRouter.post(
      '/workbench/chat',
      AuthenticationController.requireLogin(),
      PermissionsMiddleware.requireAiAccess,
      WorkbenchController.chat
    )

    // MongoDB persistent AI chat history routes (Overlay extension)
    webRouter.get(
      '/workbench/threads',
      AuthenticationController.requireLogin(),
      WorkbenchHistoryController.listThreads
    )
    webRouter.get(
      '/workbench/threads/:threadId',
      AuthenticationController.requireLogin(),
      WorkbenchHistoryController.getThread
    )
    webRouter.patch(
      '/workbench/threads/:threadId',
      AuthenticationController.requireLogin(),
      WorkbenchHistoryController.renameThread
    )
    webRouter.delete(
      '/workbench/threads/:threadId',
      AuthenticationController.requireLogin(),
      WorkbenchHistoryController.deleteThread
    )
  },
}
