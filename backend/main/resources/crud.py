from .. import db


def delete_entity(entity, message):
    db.session.delete(entity)
    db.session.commit()
    return {"message": message}, 200
