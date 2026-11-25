from pydantic import BaseModel


class MessageResponse(BaseModel):
    message: str


class StatusUpdate(BaseModel):
    is_active: bool
