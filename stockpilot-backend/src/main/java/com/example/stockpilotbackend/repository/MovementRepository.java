package com.example.stockpilotbackend.repository;

import com.example.stockpilotbackend.entity.InventoryMovement;
import com.example.stockpilotbackend.entity.MovementType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface MovementRepository extends JpaRepository<InventoryMovement, Long> {

    List<InventoryMovement> findAllByOrderByIdDesc();

    long countByType(MovementType type);

    boolean existsByUserId(Long userId);

    @Query("""
            select m from InventoryMovement m
            where (:productId is null or m.product.id = :productId)
              and (:type is null or m.type = :type)
              and (:dateFrom is null or m.createdAt >= :dateFrom)
              and (:dateTo is null or m.createdAt <= :dateTo)
            order by m.id desc
            """)
    List<InventoryMovement> search(@Param("productId") Long productId,
                                   @Param("type") MovementType type,
                                   @Param("dateFrom") LocalDateTime dateFrom,
                                   @Param("dateTo") LocalDateTime dateTo);

    @Query("select coalesce(sum(m.quantity), 0) from InventoryMovement m where m.type = :type")
    Integer sumQuantityByType(@Param("type") MovementType type);
}
