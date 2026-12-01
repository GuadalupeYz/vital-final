from main.utils.validation import json_body
from .. import db

READONLY_ATTRS = frozenset({"id", "create_at", "update_at"})


def apply_attrs(entity, data=None, readonly=READONLY_ATTRS):
    payload = json_body() if data is None else data
    for key, value in payload.items():
        if key in readonly:
            continue
        setattr(entity, key, value)
    db.session.add(entity)
    db.session.commit()
    return entity.to_json(), 200


def delete_entity(entity, message):
    db.session.delete(entity)
    db.session.commit()
    return {"message": message}, 200
