from flask_restful import Api
from flask_jwt_extended.exceptions import JWTExtendedException
from jwt.exceptions import InvalidTokenError


class JWTApi(Api):
    """Deja las excepciones JWT a los manejadores registrados por JWTManager."""

    def error_router(self, original_handler, error):
        if isinstance(error, (JWTExtendedException, InvalidTokenError)):
            return original_handler(error)
        return super().error_router(original_handler, error)
