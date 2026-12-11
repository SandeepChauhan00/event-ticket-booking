function createAuthController(authService) {
  return {
    register: async (req, res, next) => {
      try { const user = await authService.register(req.body || {}); res.status(201).json({ success: true, user }); }
      catch (e) { next(e); }
    },
    login: async (req, res, next) => {
      try { res.json({ success: true, ...(await authService.login(req.body || {})) }); }
      catch (e) { next(e); }
    },
  };
}
module.exports = { createAuthController };
