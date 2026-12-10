CREATE TABLE categories (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(255),
    created_at datetime(6) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_categories_name (name)
) ENGINE=InnoDB;

CREATE TABLE users (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL,
    created_at datetime(6) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE products (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(150) NOT NULL,
    description VARCHAR(255),
    price DECIMAL(12, 2) NOT NULL,
    current_stock INT NOT NULL,
    minimum_stock INT NOT NULL,
    category_id BIGINT NOT NULL,
    created_at datetime(6) NOT NULL,
    PRIMARY KEY (id),
    KEY fk_products_category (category_id),
    CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories (id)
        ON DELETE NO ACTION ON UPDATE NO ACTION
) ENGINE=InnoDB;

CREATE TABLE inventory_movements (
    id BIGINT NOT NULL AUTO_INCREMENT,
    type VARCHAR(10) NOT NULL,
    quantity INT NOT NULL,
    description VARCHAR(255),
    product_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    created_at datetime(6) NOT NULL,
    PRIMARY KEY (id),
    KEY fk_movements_product (product_id),
    KEY fk_movements_user (user_id),
    CONSTRAINT fk_movements_product FOREIGN KEY (product_id) REFERENCES products (id)
        ON DELETE NO ACTION ON UPDATE NO ACTION,
    CONSTRAINT fk_movements_user FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE NO ACTION ON UPDATE NO ACTION
) ENGINE=InnoDB;
