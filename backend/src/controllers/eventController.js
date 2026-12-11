function createEventController(eventService) {
  return { create: (req,res,next) => { try { res.status(201).json({ success:true, event: eventService.create(req.body||{}) }); } catch(e){ next(e); } } };
}
module.exports = { createEventController };
