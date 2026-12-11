function createEventController(eventService) {
  const wrap = (fn) => (req,res,next) => { try { fn(req,res); } catch(e){ next(e); } };
  return {
    create: wrap((req,res) => res.status(201).json({ success:true, event: eventService.create(req.body||{}) })),
    list: wrap((req,res) => res.json({ success:true, events: eventService.list() })),
    search: wrap((req,res) => res.json({ success:true, events: eventService.search(req.query) })),
    update: wrap((req,res) => res.json({ success:true, event: eventService.update(req.params.id, req.body||{}) })),
    remove: wrap((req,res) => { eventService.remove(req.params.id); res.json({ success:true, message:'Event deleted.' }); }),
    addSeats: wrap((req,res) => res.json({ success:true, event: eventService.addSeats(req.params.id, (req.body||{}).seats) })),
  };
}
module.exports = { createEventController };
