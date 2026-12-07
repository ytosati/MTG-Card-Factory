"""The owner of saved data: in local mode, the single implicit local user.
Details: specs/plan.md, section 16.2.
"""

from django.contrib.auth import get_user_model

# The one user of local mode (see spec RN-63). It has no usable password: nobody signs in as it.
LOCAL_USERNAME = "local"


def ensure_local_user():
    """The single local user, created when missing; safe to call again."""
    user_model = get_user_model()
    user = user_model.objects.filter(username=LOCAL_USERNAME).first()
    if user is None:
        user = user_model(username=LOCAL_USERNAME)
        user.set_unusable_password()
        user.save()
    return user


def local_user():
    """The single local user; raises when the upgrade has not created it yet."""
    return get_user_model().objects.get(username=LOCAL_USERNAME)


def request_owner(request):
    """The owner a request acts as; in local mode every request acts as the local user (see spec RN-63).

    The upgrade already created it; creating it here when missing keeps a request from failing on a database
    that was never upgraded (a test database, for one).
    """
    return ensure_local_user()
