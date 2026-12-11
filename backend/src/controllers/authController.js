function createAuthController(authService) {
  return {
    register: async (req, res, next) => {
      try { const user = await authService.register(req.body || {}); res.status(201).json({ success: true, user }); }
      catch (e) { next(e); }
    },
  };
}
module.exports = { createAuthController };
