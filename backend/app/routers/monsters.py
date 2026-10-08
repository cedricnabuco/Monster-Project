"""Monster catalog endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import crud, schemas
from app.database import get_db

router = APIRouter(prefix="/monsters", tags=["monsters"])


@router.get("", response_model=list[schemas.MonsterOut])
def list_monsters(db: Session = Depends(get_db)) -> list:
    return crud.list_monsters(db)


@router.get("/ranking", response_model=list[schemas.MonsterOut])
def ranking(db: Session = Depends(get_db)) -> list:
    return crud.ranking(db)


@router.post("", response_model=schemas.MonsterOut, status_code=status.HTTP_201_CREATED)
def create_monster(
    payload: schemas.MonsterCreate, db: Session = Depends(get_db)
) -> schemas.MonsterOut:
    try:
        return crud.create_monster(db, payload)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A monster with that name already exists.",
        ) from exc


@router.get("/{monster_id}", response_model=schemas.MonsterOut)
def get_monster(monster_id: int, db: Session = Depends(get_db)) -> schemas.MonsterOut:
    monster = crud.get_monster(db, monster_id)
    if monster is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Monster not found")
    return monster


@router.patch("/{monster_id}", response_model=schemas.MonsterOut)
def update_monster(
    monster_id: int, payload: schemas.MonsterUpdate, db: Session = Depends(get_db)
) -> schemas.MonsterOut:
    monster = crud.get_monster(db, monster_id)
    if monster is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Monster not found")
    return crud.update_monster(db, monster, payload)


@router.delete("/{monster_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_monster(monster_id: int, db: Session = Depends(get_db)) -> Response:
    monster = crud.get_monster(db, monster_id)
    if monster is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Monster not found")
    crud.delete_monster(db, monster)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
