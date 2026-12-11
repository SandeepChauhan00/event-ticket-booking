function createBookingController(bookingService) {
  const wrap = (fn) => (req,res,next) => { try { fn(req,res); } catch(e){ next(e); } };
  return {
    book: wrap((req,res) => res.status(201).json({ success:true, booking: bookingService.book(req.user.id, req.params.id, (req.body||{}).tickets) })),
    listMine: wrap((req,res) => res.json({ success:true, bookings: bookingService.listMine(req.user.id) })),
    cancel: wrap((req,res) => res.json({ success:true, booking: bookingService.cancel(req.user.id, req.params.id) })),
  };
}
module.exports = { createBookingController };
