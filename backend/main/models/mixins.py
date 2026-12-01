from .. import db
from ..utils.fechas import iso_utc


class TimestampMixin:
    id = db.Column(db.Integer, primary_key=True)
    create_at = db.Column(db.DateTime, nullable=False, default=db.func.now())
    update_at = db.Column(db.DateTime, nullable=False, default=db.func.now())

    def timestamps_json(self):
        return {
            "create_at": iso_utc(self.create_at),
            "update_at": iso_utc(self.update_at),
        }
