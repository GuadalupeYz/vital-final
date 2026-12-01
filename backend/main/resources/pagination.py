from flask import request
from main.utils.validation import integer


def pagination_args(default_per_page=10):
    return (
        integer(request.args.get("page", 1), "page", minimum=1),
        integer(request.args.get("per_page", default_per_page), "per_page", minimum=1),
    )


def paginate_response(query, key, default_per_page=10, max_per_page=20, serializer=None):
    page, per_page = pagination_args(default_per_page=default_per_page)
    kwargs = {"page": page, "per_page": per_page, "error_out": False}
    if max_per_page is not None:
        kwargs["max_per_page"] = max_per_page
    pagina = query.paginate(**kwargs)
    serialize = serializer or (lambda item: item.to_json())
    return {
        key: [serialize(item) for item in pagina.items],
        "total": pagina.total,
        "page": pagina.page,
        "pages": pagina.pages,
        "per_page": pagina.per_page,
    }, 200
