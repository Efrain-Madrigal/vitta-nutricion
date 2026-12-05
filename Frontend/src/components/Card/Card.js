import React from 'react';
import './Card.css';

function Card({ title, valor, description }) {
  return (
    <div className="Card">
      <h2>{title}</h2>
      <p>{description}</p>
      <span>{valor}</span>
    </div>
  );
}

export default Card;